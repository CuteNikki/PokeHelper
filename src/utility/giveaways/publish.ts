import { type Guild, type GuildTextBasedChannel, messageLink, roleMention, TextDisplayBuilder, time, TimestampStyles } from 'discord.js';

import { getFeatureSwitches } from 'database/features';
import {
  forgetReactionGiveaways,
  getGiveaway,
  isEndPassed,
  type Giveaway,
  MAX_ACTIVE_GIVEAWAYS,
  setGiveawayMessage,
  startGiveaway,
  unstartGiveaway,
} from 'database/giveaways';

import { formatPermissions } from 'utility/discord';
import { formatNumber } from 'utility/duration';
import { GIVEAWAY_CHANNEL_PERMISSIONS } from 'utility/giveaways/ids';
import { logGiveaway } from 'utility/giveaways/logs';
import { buildGiveawayPost, type PostState } from 'utility/giveaways/post';
import {
  addOwnReaction,
  fetchGiveawayMessage,
  isReactionGiveaway,
  REACTION_GIVEAWAY_PERMISSIONS,
  readReactionEntriesSoon,
  removeOwnReaction,
} from 'utility/giveaways/reactions';
import { rulesOf } from 'utility/giveaways/rules';
import { getTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import type { ResponsePayload } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';

/**
 * A giveaway's post as it's sent and edited, in the server's language from when it started, so everyone sees the same.
 * With a ping role, the role is mentioned above it. Only sending it pings, as edits never do.
 */
export function renderPost(guild: Guild, giveaway: Giveaway, state: PostState): ResponsePayload {
  const t = getTranslate(giveaway.locale);
  const post = buildGiveawayPost(
    giveaway,
    rulesOf(giveaway, (roleId) => guild.roles.cache.has(roleId)),
    state,
    t,
  );
  if (!giveaway.pingRoleId || giveaway.status !== 'active') return post;
  return {
    ...post,
    components: [new TextDisplayBuilder().setContent(roleMention(giveaway.pingRoleId)), ...(post.components ?? [])],
    allowedMentions: { parse: [], roles: [giveaway.pingRoleId] },
  };
}

function postChannel(guild: Guild, channelId: string): GuildTextBasedChannel | null {
  const channel = guild.channels.cache.get(channelId);
  return channel?.isTextBased() ? channel : null;
}

/**
 * Start a reaction giveaway on its message: react to it for people to click, start it, and enter who reacted already. Everything that
 * can fail is checked before it starts, so it never runs on a message the bot can't see.
 */
async function startOnMessage(guild: Guild, draft: Giveaway & { reactionEmoji: string }, byId: string, t: Translate): Promise<StartResult> {
  const missing = missingBotPermissions(guild, draft.channelId, REACTION_GIVEAWAY_PERMISSIONS);
  if (missing.length > 0) return { error: t('giveaway.draft.missingPermissions', { permissions: formatPermissions(missing, t) }) };
  const message = draft.messageId ? await fetchGiveawayMessage(guild, draft.channelId, draft.messageId) : null;
  if (message === null) return { error: t('giveaway.draft.messageGone') };
  if (!message) return { error: t('giveaway.draft.postFailed') };
  // A server emoji the bot can't use, like one of a server it isn't on or one that's locked, can't be put on it
  if (!(await addOwnReaction(message, draft.reactionEmoji))) return { error: t('giveaway.draft.reactFailed') };

  // Refused, it stays a draft, so its reaction is taken back. Not when it's no draft anymore, as it may have been started meanwhile
  // Only tidying up, which mustn't replace why it was refused
  const takeBack = () => removeOwnReaction(guild, draft).catch((error: unknown) => logger.debug(error, `Failed to take back the reaction of ${draft.id}`));
  const started = await startGiveaway(guild.id, draft.id).catch(async (error: unknown) => {
    await takeBack();
    throw error;
  });
  if (started === 'notDraft') return { error: t('giveaway.draft.gone') };
  if (started === 'full') {
    await takeBack();
    return { error: t('giveaway.draft.full', { max: formatNumber(MAX_ACTIVE_GIVEAWAYS, t) }) };
  }
  if (started === 'endPassed') {
    await takeBack();
    return { error: t('giveaway.draft.endPassed') };
  }
  forgetReactionGiveaways(guild.id);
  // In the background, as a message with many reactions takes a while to read
  readReactionEntriesSoon(guild, started.id);

  await logGiveaway(guild, 'giveawayStarted', started, byId, (logT) => [
    started.endsAt ? logT('logs.giveaways.ends', { time: time(started.endsAt, TimestampStyles.LongDateShortTime) }) : null,
  ]);
  return { link: message.url, channelId: draft.channelId };
}

type StartResult = { error: string } | { link: string; channelId: string };

/**
 * Start a draft and post it.
 * @returns What to tell whoever started it: a link to it, or why it couldn't be started.
 */
export async function publishDraft(guild: Guild, giveawayId: string, byId: string, t: Translate): Promise<StartResult> {
  const [draft, { giveawaysEnabled }] = await Promise.all([getGiveaway(guild.id, giveawayId), getFeatureSwitches(guild.id)]);
  if (draft?.status !== 'draft') return { error: t('giveaway.draft.gone') };
  if (!giveawaysEnabled) return { error: t('giveaway.draft.off') };
  // Checked before anything is done, like reacting to the message, though starting checks it again
  if (isEndPassed(draft)) return { error: t('giveaway.draft.endPassed') };
  if (isReactionGiveaway(draft)) return startOnMessage(guild, draft, byId, t);

  // Checked before it starts, so a giveaway is never running without a post
  const channel = postChannel(guild, draft.channelId);
  if (!channel) return { error: t('giveaway.draft.missingChannel') };
  const missing = missingBotPermissions(guild, channel.id, GIVEAWAY_CHANNEL_PERMISSIONS);
  if (missing.length > 0) return { error: t('giveaway.draft.missingPermissions', { permissions: formatPermissions(missing, t) }) };

  const started = await startGiveaway(guild.id, giveawayId);
  if (started === 'notDraft') return { error: t('giveaway.draft.gone') };
  if (started === 'full') return { error: t('giveaway.draft.full', { max: formatNumber(MAX_ACTIVE_GIVEAWAYS, t) }) };
  if (started === 'endPassed') return { error: t('giveaway.draft.endPassed') };

  let message;
  try {
    message = await channel.send(renderPost(guild, started, { participants: 0, winners: [] }));
  } catch (error) {
    // Like when the permissions changed meanwhile. Back to a draft, so it can be started again once it can be posted
    logger.warn(error, `Failed to post giveaway ${started.id} in channel ${channel.id} of guild ${guild.id}`);
    await unstartGiveaway(started.id, draft.endsAt);
    return { error: t('giveaway.draft.postFailed') };
  }

  try {
    await setGiveawayMessage(started.id, message.id);
  } catch (error) {
    // Without the post saved, it would never be updated or show its winners, and going back to a draft would leave it up saying it
    // ended. So it's taken down again, and starting the draft again posts it anew
    logger.error(error, `Failed to save the post of giveaway ${started.id}`);
    await message.delete().catch(() => null);
    await unstartGiveaway(started.id, draft.endsAt).catch(() => null);
    return { error: t('giveaway.draft.postFailed') };
  }

  await logGiveaway(guild, 'giveawayStarted', { ...started, messageId: message.id }, byId, (logT) => [
    started.endsAt ? logT('logs.giveaways.ends', { time: time(started.endsAt, TimestampStyles.LongDateShortTime) }) : null,
  ]);
  return { link: messageLink(channel.id, message.id, guild.id), channelId: channel.id };
}
