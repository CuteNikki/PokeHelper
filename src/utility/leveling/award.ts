import type { GuildMember, GuildTextBasedChannel } from 'discord.js';
import { t } from 'i18next';

import { addXpToUser, getLevelFromXP } from 'database/leveling';
import type { XpSource } from 'database/levelingTracking';
import { ensureUser } from 'database/user';

import type { GuildLeveling, GuildLevelingReward, LevelingMultiplier } from 'generated/prisma/client';
import { guildTranslate } from 'utility/i18next';
import { buildLevelUpMessage } from 'utility/leveling/messages';
import { syncRewardRoles } from 'utility/leveling/rewards';
import { applyMultiplier, getMultiplier, type XpContext } from 'utility/leveling/rules';
import { logger } from 'utility/logger';
import { logFailure } from 'utility/response';

type LevelingConfig = GuildLeveling & { rewards: GuildLevelingReward[]; multipliers: LevelingMultiplier[] };

/** The XP for a message, or a minute in voice, before multipliers. */
const MIN_XP = 15;
const MAX_XP = 25;

/**
 * Give a member XP, with the multipliers of where they earned it, and the reward roles they reached. A level up is announced in
 * the level up channel, or without one in `channel`, which is where they wrote or the voice channel they're in.
 * @param source The message or the minute in voice it's for.
 */
export async function awardXp(member: GuildMember, config: LevelingConfig, context: XpContext, channel: GuildTextBasedChannel, source: XpSource) {
  const baseXp = Math.floor(Math.random() * (MAX_XP - MIN_XP + 1)) + MIN_XP;
  const xpToAdd = applyMultiplier(baseXp, getMultiplier(config.multipliers, context));

  await ensureUser(member.id);
  const levelingData = await addXpToUser(member.guild.id, member.id, xpToAdd, baseXp, source);

  const newLevel = getLevelFromXP(levelingData.xp);
  const oldLevel = getLevelFromXP(levelingData.xp - xpToAdd);

  // Checked with every XP gain, so rewards added later and roles lost by leaving and coming back are given too
  const givenRoles = await syncRewardRoles(member, config.rewards, newLevel).catch((error: unknown) => {
    logger.error(error, t('system.leveling.failedAssignment', { level: newLevel, user: member.user.tag, id: member.id, guild: member.guild.id }));
    return [];
  });

  // Rewards above are given either way, only the announcement can be turned off
  if (newLevel <= oldLevel || !config.levelUpMessages) return;

  const targetChannel = member.guild.channels.cache.get(config.levelUpChannelId ?? channel.id) ?? channel;
  if (!targetChannel.isSendable()) return;

  // The rewards are above either way, so a message that couldn't be built is only logged too
  await buildLevelUpMessage(
    member,
    config,
    { level: newLevel, oldLevel, totalXp: levelingData.xp, channelId: channel.id, rewardRoleIds: givenRoles },
    guildTranslate(member.guild),
    targetChannel.id,
  )
    .then((message) => targetChannel.send(message))
    .catch(logFailure(t('system.leveling.failedMessage', { level: newLevel, user: member.user.tag, id: member.id, guild: member.guild.id })));
}
