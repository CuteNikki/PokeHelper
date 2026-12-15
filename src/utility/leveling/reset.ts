import { ContainerBuilder, MessageFlags, TextDisplayBuilder, userMention, type Client, type Guild } from 'discord.js';

import { getActiveLevelingConfigs, getLevelFromXP, getTopUsersByXP, processResetTransaction, type ResetPeriod } from 'database/leveling';

import type { GuildLeveling } from 'generated/prisma/client';
import { fetchMember, findMember } from 'utility/discord';
import { formatNumber } from 'utility/duration';
import { guildTranslate } from 'utility/i18next';
import { isResetDue } from 'utility/leveling/rules';
import { logger } from 'utility/logger';
import { canGiveRole } from 'utility/roles';
import { ownsGuild } from 'utility/shards';
import { ThemeColors } from 'utility/theme';

/** A server's settings and state of the weekly or monthly winner. */
function resetState(config: GuildLeveling, period: ResetPeriod) {
  return period === 'weekly'
    ? {
        reward: config.weeklyReward,
        lastResetAt: config.weeklyLastResetAt,
        lastWinner: config.weeklyLastWinner,
        winnerRole: config.weeklyWinnerRole,
        announce: config.weeklyResetMessages,
      }
    : {
        reward: config.monthlyReward,
        lastResetAt: config.monthlyLastResetAt,
        lastWinner: config.monthlyLastWinner,
        winnerRole: config.monthlyWinnerRole,
        announce: config.monthlyResetMessages,
      };
}

/**
 * Take the winner's role from the last weekly or monthly winner, if they still have it.
 * @throws {Error} When Discord couldn't be asked, so the reset is tried again later, instead of the winner keeping the role.
 */
async function takeWinnerRole(guild: Guild, period: ResetPeriod, userId: string, roleId: string) {
  const member = await fetchMember(guild, userId);
  if (member === undefined) throw new Error(`Discord couldn't be asked about the last ${period} winner ${userId}`);
  if (!member?.roles.cache.has(roleId)) return;
  await member.roles.remove(roleId).catch((err: unknown) => logger.error(err, `Failed to remove ${period} role from ${userId}:`));
}

/** Take the roles from the last weekly and monthly winners, like before the settings are reset, which forgets who won. */
export async function takeWinnerRoles(guild: Guild, config: GuildLeveling) {
  for (const period of ['weekly', 'monthly'] as const) {
    const state = resetState(config, period);
    const roleId = state.winnerRole ?? state.reward;
    if (state.lastWinner && roleId) await takeWinnerRole(guild, period, state.lastWinner, roleId);
  }
}

/**
 * Reset the weekly or monthly XP of every server where a new week or month started since the last reset, crown the winner and announce them.
 * Runs regularly instead of only right when it starts, so a week or month isn't skipped when the bot was offline then.
 */
export async function runResetJob(client: Client, period: ResetPeriod) {
  const now = new Date();
  // Only this process's own servers, as the others could be fetched too, and would be reset by every process
  const guildConfigs = (await getActiveLevelingConfigs()).filter(
    (config) => ownsGuild(client, config.guildId) && isResetDue(period, resetState(config, period).lastResetAt, config.createdAt, now),
  );

  for (const config of guildConfigs) {
    try {
      const guildId = config.guildId;
      const state = resetState(config, period);
      const roleId = state.reward;

      const guild = await client.guilds.fetch(guildId).catch(() => null);
      if (!guild) continue;
      const t = guildTranslate(guild);
      const canGiveRewardRole = roleId !== null && canGiveRole(guild, roleId);

      // The role the last winner got, which may not be the one set now. Winners from before that was remembered got the one set now
      const previousRole = state.winnerRole ?? roleId;
      // Kept when they also hold it as the other period's winner, like when weekly and monthly give the same role
      const other = resetState(config, period === 'weekly' ? 'monthly' : 'weekly');
      const keptByOther = other.lastWinner === state.lastWinner && (other.winnerRole ?? other.reward) === previousRole;
      if (previousRole && state.lastWinner && !keptByOther) await takeWinnerRole(guild, period, state.lastWinner, previousRole);

      const topUsers = await getTopUsersByXP(guildId, period, 5, 0, 'desc');
      const topUser = topUsers[0]?.xp ? topUsers[0] : undefined;

      // Always recorded, also without a winner, so the reset isn't due again until the next week or month
      const newWinner = topUser && canGiveRewardRole ? await findMember(guild, topUser.userId) : null;
      const gaveRole = newWinner
        ? await newWinner.roles.add(roleId!).then(
            () => true,
            (err: unknown) => {
              logger.error(err, `Failed to add ${period} role to ${topUser!.userId}:`);
              return false;
            },
          )
        : false;
      await processResetTransaction(guildId, period, topUser?.userId ?? null, gaveRole ? roleId : null);
      // Without the announcement, the reset and the role still happen
      if (!topUser || !state.announce) continue;

      const channel = config.winnersChannelId ? guild.channels.cache.get(config.winnersChannelId) : undefined;
      if (!channel?.isSendable()) continue;
      const ranking = topUsers.map((entry, index) =>
        t('leveling.leaderboard.entry', {
          user: userMention(entry.userId),
          level: formatNumber(getLevelFromXP(entry.xp), t),
          xp: formatNumber(entry.xp, t),
          position: formatNumber(index + 1, t),
        }),
      );
      await channel
        .send({
          components: [
            new ContainerBuilder()
              .setAccentColor(ThemeColors.warning)
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  [t(`leveling.${period}Reset.message`, { winner: userMention(topUser.userId), xp: formatNumber(topUser.xp, t) }), ...ranking].join('\n'),
                ),
              ),
          ],
          flags: [MessageFlags.IsComponentsV2],
          allowedMentions: { users: [] },
        })
        .catch((err: unknown) => logger.error(err, `Failed to send ${period} winner announcement in guild ${guildId}:`));
    } catch (error) {
      logger.error(error, `Error processing ${period} reset for guild ${config.guildId}:`);
    }
  }
}
