import type { Client, Guild } from 'discord.js';

import { getTopUsersByXP, getXpTotals } from 'database/leveling';
import { endRound, getActiveRounds, type RoundWithLast } from 'database/levelingRounds';

import type { GuildLeveling, LevelingRoundResult } from 'generated/prisma/client';
import { fetchMember } from 'utility/discord';
import { guildTranslate } from 'utility/i18next';
import { buildWinnerMessage, MAX_PLACES } from 'utility/leveling/messages';
import { endedRounds, type Span } from 'utility/leveling/rounds';
import { logger } from 'utility/logger';
import { canGiveRole } from 'utility/roles';
import { ownsGuild } from 'utility/shards';

type Win = Pick<LevelingRoundResult, 'winnerId' | 'roleId'>;
const isSameWin = (a: Win | undefined, b: Win) => a?.winnerId === b.winnerId && a?.roleId === b.roleId;

/**
 * Take the winner's role from whoever won a round last, if they still have it. They keep it when they also got it from another round of the
 * server, like when the week and the month give the same role.
 * @throws {Error} When Discord couldn't be asked, so it's tried again later, instead of the winner keeping the role.
 */
export async function takeWinnerRole(guild: Guild, round: RoundWithLast, rounds: RoundWithLast[]) {
  const last = round.results[0];
  if (!last?.winnerId || !last.roleId) return;
  if (rounds.some((other) => other.id !== round.id && isSameWin(other.results[0], last))) return;

  const { winnerId, roleId } = last;
  const member = await fetchMember(guild, winnerId);
  if (member === undefined) throw new Error(`Discord couldn't be asked about the last winner ${winnerId}`);
  if (!member?.roles.cache.has(roleId)) return;
  await member.roles.remove(roleId).catch((err: unknown) => logger.error(err, `Failed to remove the winner role from ${winnerId}:`));
}

/** Take the roles from everyone who won a round last, like before the settings are reset, which forgets who won. */
export async function takeWinnerRoles(guild: Guild, rounds: RoundWithLast[]) {
  // Someone who has the same role from several rounds loses it with the last of them
  const left = [...rounds];
  for (let round = left.shift(); round; round = left.shift()) await takeWinnerRole(guild, round, left);
}

/**
 * End a round: its winner gets the role from the last one and is announced, and the next one starts.
 * @throws {Error} When Discord couldn't be asked about either winner, before anything is noted, so it's tried again later.
 */
async function crownWinner(guild: Guild, config: GuildLeveling & { rounds: RoundWithLast[] }, round: RoundWithLast, ended: Span, next: Date) {
  await takeWinnerRole(guild, round, config.rounds);
  const topUsers = await getTopUsersByXP(guild.id, ended, MAX_PLACES);
  const totals = await getXpTotals(guild.id, ended);
  const topUser = topUsers[0]?.xp ? topUsers[0] : undefined;

  const { roleId } = round;
  const winner = topUser && roleId !== null && canGiveRole(guild, roleId) ? await fetchMember(guild, topUser.userId) : null;
  if (winner === undefined) throw new Error(`Discord couldn't be asked about the winner ${topUser?.userId}`);
  const gaveRole = winner
    ? await winner.roles.add(roleId!).then(
        () => true,
        (err: unknown) => {
          logger.error(err, `Failed to add the winner role to ${topUser!.userId}:`);
          return false;
        },
      )
    : false;
  // Always noted, also without a winner, so the round isn't ended again
  const result = await endRound(round, ended, next, { winnerId: topUser?.userId ?? null, xp: topUser?.xp ?? 0, roleId: gaveRole ? roleId : null });
  if (!result) return;
  round.startedAt = next;
  round.results = [result];

  // Without the announcement, the round still starts over and the role moves on
  const channel = config.winnersChannelId ? guild.channels.cache.get(config.winnersChannelId) : undefined;
  if (!topUser || !round.announce || !channel?.isSendable()) return;
  const ranking = { top: [topUser, ...topUsers.slice(1)] as [typeof topUser, ...typeof topUsers], ...totals, roleId: result.roleId };
  await buildWinnerMessage(guild, round, ranking, guildTranslate(guild), channel.id)
    .then((message) => channel.send(message))
    .catch((err: unknown) => logger.error(err, `Failed to announce the winner of round ${round.id} in guild ${guild.id}:`));
}

/**
 * End every round that's over and start the next one, with a winner who gets its role and is announced. Runs regularly instead of only at
 * midnight, so none is skipped when the bot was offline then.
 */
export async function runRoundsJob(client: Client, now = new Date()) {
  // Only this process's own servers, as the others could be fetched too, and their rounds would be ended by every process
  const configs = (await getActiveRounds()).filter(({ guildId }) => ownsGuild(client, guildId));
  for (const config of configs) {
    const due = config.rounds.filter((round) => endedRounds(round, now).length > 0);
    if (due.length === 0) continue;
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    if (!guild) continue;

    // One after the other, so when several end together, each sees who won the ones before it
    for (const round of due) {
      try {
        const ended = endedRounds(round, now);
        // After the bot was offline for several, only the ones with XP have a winner. Without any, the last one ends without
        const totals = await Promise.all(ended.map((span) => getXpTotals(guild.id, span)));
        const earned = ended.filter((_, index) => totals[index]!.members > 0);
        const crowned = earned.length > 0 ? earned : ended.slice(-1);
        for (const span of crowned) await crownWinner(guild, config, round, span, span === crowned.at(-1) ? ended.at(-1)!.to : span.to);
      } catch (error) {
        logger.error(error, `Failed to end round ${round.id} of guild ${guild.id}:`);
      }
    }
  }
}
