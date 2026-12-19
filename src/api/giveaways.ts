import { createHash } from 'node:crypto';

import { type APIMessageComponentEmoji, type APIMessageTopLevelComponent, ButtonStyle, ComponentType, formatEmoji, type Guild, messageLink } from 'discord.js';

import type { Access } from 'api/access';
import { blockedChannels, checkChannelFor, checkKnownRoles, checkRoles } from 'api/checks';
import { asBoolean, asFields, asListOf, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import type { GiveawayAnswer, GiveawayCreateAnswer, GiveawayProblem, GiveawaysAnswer, GiveawaySettings, GiveawaySummary, GiveawayWinnerInfo } from 'api/types';
import { peopleOf } from 'api/people';
import { settle } from 'api/wait';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import {
  cancelGiveaway,
  countEntries,
  countGiveaways,
  isEndPassed,
  createDraft,
  deleteGiveaway,
  getAllWinners,
  getGiveaway,
  getGiveawayByMessage,
  type Giveaway,
  listDrafts,
  listGiveaways,
  MAX_ACTIVE_GIVEAWAYS,
  MAX_BONUS,
  MAX_CLAIM_MINUTES,
  MAX_DESCRIPTION_LENGTH,
  MAX_DRAFTS,
  MAX_DURATION_MINUTES,
  MAX_HOST_LENGTH,
  MAX_PLACE_PRIZE_LENGTH,
  MAX_PLACE_PRIZES,
  MAX_PRIZE_LENGTH,
  MAX_RULE_ROLES,
  MAX_WINNERS,
  MIN_CLAIM_MINUTES,
  MIN_DURATION_MINUTES,
  MIN_WINNERS,
  setGiveawayRoles,
  setPlacePrizes,
  updateGiveaway,
} from 'database/giveaways';
import { getGuildLevelingConfiguration } from 'database/leveling';

import { parseMessageLink } from 'utility/discord';
import { MINUTE } from 'utility/duration';
import { MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import { endGiveaway, refreshEntriesSoon, rerollWinners } from 'utility/giveaways/end';
import { GIVEAWAY_CHANNEL_PERMISSIONS, GIVEAWAY_CHANNEL_TYPES } from 'utility/giveaways/ids';
import { logGiveaway } from 'utility/giveaways/logs';
import { prizeOf } from 'utility/giveaways/prizes';
import { publishDraft, renderPost } from 'utility/giveaways/publish';
import { fetchGiveawayMessage, isReactionGiveaway, REACTION_GIVEAWAY_PERMISSIONS, removeOwnReaction, takeDownPost } from 'utility/giveaways/reactions';
import { syncPost } from 'utility/giveaways/sync';
import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { convertMessage } from 'utility/messages/convert';
import type { Block, ButtonColor, MessageButton, MessageContent } from 'utility/messages/types';
import { newId } from 'utility/messages/content';
import { missingBotPermissions } from 'utility/settings';
import { usableEmojis } from 'utility/welcome/mentions';

/** The longest someone can have to be on the server, or their account be old, which is as long as Discord has been around. Like in /giveaway. */
const MAX_AGE_MINUTES = 20 * 365 * 24 * 60;
const MAX_LEVEL = 1000;

const CHANNEL_TYPES = [...GIVEAWAY_CHANNEL_TYPES];

const invalid = () => new ApiError('invalid');

/** A whole number in a range, or null where none is allowed. */
const asWhole =
  (min: number, max: number) =>
  (value: unknown): number => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw invalid();
    return value;
  };

/** A text without what's around it, where one that's empty is none. */
const asOptionalText = (max: number) => (value: unknown) => orNull(asText(max))(value)?.trim() || null;

/** The settings as the page sends them, with everything in them checked except for whether they fit the server. */
export function asGiveawaySettings(value: unknown): GiveawaySettings {
  const sent = asFields(value);
  const prize = asText(MAX_PRIZE_LENGTH)(sent.prize).trim();
  if (!prize) throw invalid();
  const roles = asUniqueList(asSnowflake, MAX_RULE_ROLES, (id) => id);
  return {
    prize,
    description: asOptionalText(MAX_DESCRIPTION_LENGTH)(sent.description),
    host: asOptionalText(MAX_HOST_LENGTH)(sent.host),
    winnerCount: asWhole(MIN_WINNERS, MAX_WINNERS)(sent.winnerCount),
    durationMinutes: asWhole(MIN_DURATION_MINUTES, MAX_DURATION_MINUTES)(sent.durationMinutes),
    endsAt: orNull(asWhole(0, Number.MAX_SAFE_INTEGER))(sent.endsAt),
    channelId: asSnowflake(sent.channelId),
    pingRoleId: orNull(asSnowflake)(sent.pingRoleId),
    requiredRoleIds: roles(sent.requiredRoleIds),
    requireAllRoles: asBoolean(sent.requireAllRoles),
    blockedRoleIds: roles(sent.blockedRoleIds),
    minLevel: orNull(asWhole(1, MAX_LEVEL))(sent.minLevel),
    minMemberMinutes: orNull(asWhole(1, MAX_AGE_MINUTES))(sent.minMemberMinutes),
    minAccountMinutes: orNull(asWhole(1, MAX_AGE_MINUTES))(sent.minAccountMinutes),
    bonusRoles: asUniqueList(
      (entry) => {
        const { roleId, bonus } = asFields(entry);
        return { roleId: asSnowflake(roleId), bonus: asWhole(1, MAX_BONUS)(bonus) };
      },
      MAX_RULE_ROLES,
      ({ roleId }) => roleId,
    )(sent.bonusRoles),
    placePrizes: asListOf((entry) => {
      const { name, count } = asFields(entry);
      const trimmed = asText(MAX_PLACE_PRIZE_LENGTH)(name).trim();
      if (!trimmed) throw invalid();
      return { name: trimmed, count: asWhole(1, MAX_WINNERS)(count) };
    }, MAX_PLACE_PRIZES)(sent.placePrizes),
    claimMinutes: orNull(asWhole(MIN_CLAIM_MINUTES, MAX_CLAIM_MINUTES))(sent.claimMinutes),
    winnerRoleId: orNull(asSnowflake)(sent.winnerRoleId),
    dmWinners: asBoolean(sent.dmWinners),
    reactionEmoji: orNull(asText(MAX_EMOJI_LENGTH))(sent.reactionEmoji),
  };
}

const roleIdsOf = (giveaway: Giveaway, kind: 'required' | 'blocked') => giveaway.roles.filter((role) => role.kind === kind).map((role) => role.roleId);

/** The saved settings. */
export const settingsOf = (giveaway: Giveaway): GiveawaySettings => ({
  prize: giveaway.prize,
  description: giveaway.description,
  host: giveaway.host,
  winnerCount: giveaway.winnerCount,
  durationMinutes: giveaway.durationMinutes,
  endsAt: giveaway.endsAt?.getTime() ?? null,
  channelId: giveaway.channelId,
  pingRoleId: giveaway.pingRoleId,
  requiredRoleIds: roleIdsOf(giveaway, 'required'),
  requireAllRoles: giveaway.requireAllRoles,
  blockedRoleIds: roleIdsOf(giveaway, 'blocked'),
  minLevel: giveaway.minLevel,
  minMemberMinutes: giveaway.minMemberMinutes,
  minAccountMinutes: giveaway.minAccountMinutes,
  bonusRoles: giveaway.roles.filter((role) => role.kind === 'bonus').map(({ roleId, bonus }) => ({ roleId, bonus })),
  placePrizes: giveaway.prizes.map(({ name, count }) => ({ name, count })),
  claimMinutes: giveaway.claimMinutes,
  winnerRoleId: giveaway.winnerRoleId,
  dmWinners: giveaway.dmWinners,
  reactionEmoji: giveaway.reactionEmoji,
});

/** By what's in the settings and where it is, as starting or ending it changes what can be changed. */
const versionOf = (giveaway: Giveaway) =>
  createHash('sha256')
    .update(JSON.stringify([giveaway.status, settingsOf(giveaway)]))
    .digest('hex');

const isChangeable = (giveaway: Giveaway) => giveaway.status === 'draft' || giveaway.status === 'active';

const summaryOf = (giveaway: Giveaway & { _count: { entries: number } }): GiveawaySummary => ({
  id: giveaway.id,
  number: giveaway.number,
  prize: giveaway.prize,
  status: giveaway.status,
  channelId: giveaway.channelId,
  endsAt: giveaway.endsAt?.getTime() ?? null,
  endedAt: giveaway.endedAt?.getTime() ?? null,
  participants: giveaway._count.entries,
  winnerCount: giveaway.winnerCount,
});

const DURATION = { min: MIN_DURATION_MINUTES, max: MAX_DURATION_MINUTES };

export async function getGiveawayList({ guild }: Access): Promise<GiveawaysAnswer> {
  const [drafts, active, ended, counts, { giveawaysEnabled }] = await Promise.all([
    listDrafts(guild.id),
    listGiveaways(guild.id, 'active'),
    listGiveaways(guild.id, 'ended'),
    countGiveaways(guild.id),
    getFeatureSwitches(guild.id),
  ]);
  return {
    settings: { enabled: giveawaysEnabled },
    giveaways: [...drafts, ...active, ...ended].map(summaryOf),
    endedTotal: counts.ended,
    limits: { drafts: MAX_DRAFTS, active: MAX_ACTIVE_GIVEAWAYS, prize: MAX_PRIZE_LENGTH, winners: MAX_WINNERS, duration: DURATION },
    blockedChannels: blockedChannels(guild, CHANNEL_TYPES, GIVEAWAY_CHANNEL_PERMISSIONS),
  };
}

/** Running giveaways wait with their draw while it's off, and are drawn once it's on again. */
export async function saveGiveawaysSwitch(access: Access, body: unknown): Promise<GiveawaysAnswer> {
  await setFeatureSwitch(access.guild.id, 'giveawaysEnabled', asBoolean(asFields(body).enabled));
  return getGiveawayList(access);
}

/** Long enough for any message link, like one of Discord's test versions. */
const MAX_LINK_LENGTH = 200;

/** The emoji a reaction giveaway enters with, as it's saved: a normal one or one the bot can use. */
function asReactionEmoji(guild: Guild, value: unknown) {
  const emoji = parseEmoji(asText(MAX_EMOJI_LENGTH)(value), usableEmojis(guild));
  if (!emoji) throw new ApiError('emoji');
  return emoji;
}

/** Where a new draft goes: a channel to post in, or a message to be on, which the bot has to be able to see and react to. */
async function placeOf(guild: Guild, input: Record<string, unknown>) {
  if (!('messageLink' in input)) {
    const channelId = asSnowflake(input.channelId);
    checkChannelFor(guild, channelId, null, CHANNEL_TYPES, GIVEAWAY_CHANNEL_PERMISSIONS);
    return { channelId };
  }
  const target = parseMessageLink(asText(MAX_LINK_LENGTH)(input.messageLink));
  if (target?.guildId !== guild.id) throw new ApiError('messageLink');
  if (!guild.channels.cache.get(target.channelId)?.isTextBased()) throw new ApiError('messageLink');
  if (missingBotPermissions(guild, target.channelId, REACTION_GIVEAWAY_PERMISSIONS).length > 0) throw new ApiError('reactions');
  const message = await fetchGiveawayMessage(guild, target.channelId, target.messageId);
  if (message === undefined) throw new ApiError('unavailable');
  if (!message) throw new ApiError('messageLink');
  if (await getGiveawayByMessage(message.id)) throw new ApiError('taken');
  return { channelId: target.channelId, messageId: message.id, reactionEmoji: asReactionEmoji(guild, input.emoji) };
}

/** Whether an end, in milliseconds, is as far from now as a giveaway can run. */
function isEndInRange(endsAt: number) {
  const minutes = (endsAt - Date.now()) / MINUTE;
  return minutes >= MIN_DURATION_MINUTES && minutes <= MAX_DURATION_MINUTES;
}

export async function createGiveawayHere({ guild, member }: Access, body: unknown): Promise<GiveawayCreateAnswer> {
  const input = asFields(body);
  const prize = asText(MAX_PRIZE_LENGTH)(input.prize).trim();
  if (!prize) throw invalid();
  const winnerCount = asWhole(MIN_WINNERS, MAX_WINNERS)(input.winnerCount);
  const durationMinutes = asWhole(MIN_DURATION_MINUTES, MAX_DURATION_MINUTES)(input.durationMinutes);
  const endsAt = input.endsAt === undefined ? null : orNull(asWhole(0, Number.MAX_SAFE_INTEGER))(input.endsAt);
  if (endsAt !== null && !isEndInRange(endsAt)) throw invalid();
  const draft = await createDraft({
    guildId: guild.id,
    ...(await placeOf(guild, input)),
    hostId: member.id,
    host: null,
    locale: guild.preferredLocale,
    prize,
    winnerCount,
    durationMinutes,
    endsAt: endsAt === null ? null : new Date(endsAt),
  }).catch((error: unknown) => {
    // Someone set one up on the same message after it was checked, as a message can only have one
    throw (error as { code?: string } | null)?.code === 'P2002' ? new ApiError('taken') : error;
  });
  if (!draft) throw new ApiError('limit');
  return { id: draft.id };
}

/** The server's giveaway with that ID. */
async function load(guild: Guild, giveawayId: string): Promise<Giveaway> {
  const giveaway = await getGiveaway(guild.id, giveawayId);
  if (!giveaway) throw new ApiError('gone');
  return giveaway;
}

const BUTTON_COLORS: Partial<Record<ButtonStyle, ButtonColor>> = {
  [ButtonStyle.Primary]: 'primary',
  [ButtonStyle.Secondary]: 'secondary',
  [ButtonStyle.Success]: 'success',
  [ButtonStyle.Danger]: 'danger',
};

/** A component of a message as far as the preview looks at it, to find the buttons in it. */
interface LooseComponent {
  type: ComponentType;
  components?: LooseComponent[];
  style?: ButtonStyle;
  label?: string;
  emoji?: APIMessageComponentEmoji;
}

/** The buttons of the post as the editor's, which only look like them, as the preview only shows them. */
function previewButtons(components: LooseComponent[]): MessageButton[] {
  return components.flatMap((component) => {
    if (component.type !== ComponentType.Button || component.style === undefined || !BUTTON_COLORS[component.style]) return [];
    const { id, name, animated } = component.emoji ?? {};
    return [
      {
        id: newId(),
        label: component.label ?? null,
        emoji: id ? formatEmoji({ id, name: name ?? undefined, animated }) : (name ?? null),
        color: BUTTON_COLORS[component.style] ?? 'secondary',
        action: { type: 'message', messageId: '' },
      },
    ];
  });
}

/** A giveaway's post as the editor shows messages. Its buttons, which are the bot's own, are put back in, as copying leaves them out. */
function previewOf(guild: Guild, giveaway: Giveaway, participants: number, winners: { userId: string | null; prize: string | null }[]): MessageContent {
  const post = renderPost(guild, giveaway, { participants, winners });
  const components = (post.components ?? []).map((component) => ('toJSON' in component ? component.toJSON() : (component as APIMessageTopLevelComponent)));
  const { content } = convertMessage({ content: '', attachments: [], embeds: [], components, fromBot: true, hasExtras: false }, usableEmojis(guild));
  const rows = (components as LooseComponent[])
    .flatMap((component) => (component.type === ComponentType.Container ? (component.components ?? []) : []))
    .filter((component) => component.type === ComponentType.ActionRow);
  const box = content.parts.find((part) => part.type === 'box');
  if (box?.type === 'box') {
    for (const row of rows) {
      const buttons = previewButtons(row.components ?? []);
      if (buttons.length > 0) box.blocks.push({ id: newId(), type: 'buttons', buttons } satisfies Block);
    }
  }
  return content;
}

/** Why a giveaway that can still be posted or changed can't be posted where it's set to. */
function problemOf(guild: Guild, giveaway: Giveaway): GiveawayProblem | null {
  if (!isChangeable(giveaway)) return null;
  // A reaction giveaway's message is forgotten once it's found to be gone, and can't be moved to another one
  if (isReactionGiveaway(giveaway) && (!giveaway.messageId || !guild.channels.cache.has(giveaway.channelId))) return 'messageGone';
  if (!guild.channels.cache.has(giveaway.channelId)) return 'channelGone';
  const needed = isReactionGiveaway(giveaway) ? REACTION_GIVEAWAY_PERMISSIONS : GIVEAWAY_CHANNEL_PERMISSIONS;
  return missingBotPermissions(guild, giveaway.channelId, needed).length > 0 ? 'permissions' : null;
}

export async function getGiveawayPage({ guild }: Access, giveawayId: string): Promise<GiveawayAnswer> {
  const giveaway = await load(guild, giveawayId);
  const [{ participants }, allWinners, { giveawaysEnabled }, leveling] = await Promise.all([
    countEntries(giveaway.id),
    getAllWinners(giveaway.id),
    getFeatureSwitches(guild.id),
    getGuildLevelingConfiguration(guild.id),
  ]);
  const winners = allWinners.filter((winner) => !winner.replacedAt);
  const winnerInfo: GiveawayWinnerInfo[] = winners.map((winner) => ({
    userId: winner.userId,
    prize: prizeOf(giveaway, winner),
    claimed: winner.claimBy || winner.claimedAt ? winner.claimedAt !== null : null,
  }));
  return {
    id: giveaway.id,
    number: giveaway.number,
    status: giveaway.status,
    settings: settingsOf(giveaway),
    version: versionOf(giveaway),
    post: previewOf(guild, giveaway, participants, winners),
    problem: problemOf(guild, giveaway),
    url: giveaway.messageId ? messageLink(giveaway.channelId, giveaway.messageId, guild.id) : null,
    participants,
    winners: winnerInfo,
    people: await peopleOf(guild, [giveaway.hostId, ...winners.flatMap((winner) => winner.userId ?? [])]),
    isFeatureOn: giveawaysEnabled,
    isLevelingOn: leveling?.enabled ?? false,
    blockedChannels: blockedChannels(guild, CHANNEL_TYPES, GIVEAWAY_CHANNEL_PERMISSIONS),
    now: Date.now(),
    limits: {
      prize: MAX_PRIZE_LENGTH,
      description: MAX_DESCRIPTION_LENGTH,
      host: MAX_HOST_LENGTH,
      winners: MAX_WINNERS,
      duration: DURATION,
      claim: { min: MIN_CLAIM_MINUTES, max: MAX_CLAIM_MINUTES },
      age: MAX_AGE_MINUTES,
      level: MAX_LEVEL,
      roles: MAX_RULE_ROLES,
      bonus: MAX_BONUS,
      placePrizes: MAX_PLACE_PRIZES,
      placePrize: MAX_PLACE_PRIZE_LENGTH,
    },
  };
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

export async function saveGiveawayPage(access: Access, giveawayId: string, body: unknown): Promise<GiveawayAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const settings = asGiveawaySettings(input.settings);
  const giveaway = await load(guild, giveawayId);
  if (!isChangeable(giveaway) || versionOf(giveaway) !== version) throw new ApiError('outdated');
  const current = settingsOf(giveaway);
  const isDraft = giveaway.status === 'draft';

  // What only a draft can change stays as it is once it runs, and only a running one has an end to move
  if (!isDraft && (settings.channelId !== current.channelId || settings.pingRoleId !== current.pingRoleId)) throw invalid();
  // A reaction giveaway stays on its message, with an emoji to change only while it's a draft, and one with its own post stays that kind
  const isOnMessage = current.reactionEmoji !== null;
  if (isOnMessage !== (settings.reactionEmoji !== null)) throw invalid();
  if (isOnMessage && (settings.channelId !== current.channelId || settings.pingRoleId !== null)) throw invalid();
  if (!isDraft && settings.reactionEmoji !== current.reactionEmoji) throw invalid();
  const reactionEmoji =
    settings.reactionEmoji !== null && settings.reactionEmoji !== current.reactionEmoji ? asReactionEmoji(guild, settings.reactionEmoji) : null;
  // A running one always has its end, and a draft can have a planned one instead of counting its duration from the start
  if (!isDraft && settings.endsAt === null) throw invalid();
  if (settings.endsAt !== null && settings.endsAt !== current.endsAt && !isEndInRange(settings.endsAt)) throw invalid();

  // A role can only be required, blocked or give bonus entries
  const bonusIds = settings.bonusRoles.map(({ roleId }) => roleId);
  const ruleIds = [...settings.requiredRoleIds, ...settings.blockedRoleIds, ...bonusIds];
  if (new Set(ruleIds).size !== ruleIds.length) throw invalid();
  const currentRuleIds = [...current.requiredRoleIds, ...current.blockedRoleIds, ...current.bonusRoles.map(({ roleId }) => roleId)];
  checkKnownRoles(
    guild,
    [...ruleIds, ...(settings.pingRoleId ? [settings.pingRoleId] : [])],
    [...currentRuleIds, ...(current.pingRoleId ? [current.pingRoleId] : [])],
  );
  checkRoles(access, settings.winnerRoleId ? [settings.winnerRoleId] : [], current.winnerRoleId ? [current.winnerRoleId] : []);
  if (isDraft && !isOnMessage) checkChannelFor(guild, settings.channelId, current.channelId, CHANNEL_TYPES, GIVEAWAY_CHANNEL_PERMISSIONS);

  const isSaved = await updateGiveaway(giveaway.id, {
    prize: settings.prize,
    description: settings.description,
    host: settings.host,
    winnerCount: settings.winnerCount,
    requireAllRoles: settings.requireAllRoles,
    minLevel: settings.minLevel,
    minMemberMinutes: settings.minMemberMinutes,
    minAccountMinutes: settings.minAccountMinutes,
    claimMinutes: settings.claimMinutes,
    winnerRoleId: settings.winnerRoleId,
    dmWinners: settings.dmWinners,
    ...(isDraft
      ? {
          durationMinutes: settings.durationMinutes,
          channelId: settings.channelId,
          pingRoleId: settings.pingRoleId,
          ...(reactionEmoji && { reactionEmoji }),
          ...(settings.endsAt !== current.endsAt && { endsAt: settings.endsAt === null ? null : new Date(settings.endsAt) }),
        }
      : settings.endsAt !== current.endsAt && { endsAt: new Date(settings.endsAt ?? Date.now()) }),
  });
  if (!isSaved) throw new ApiError('outdated');

  const bonusChanged = JSON.stringify(settings.bonusRoles) !== JSON.stringify(current.bonusRoles);
  if (!sameList(settings.requiredRoleIds, current.requiredRoleIds)) {
    await setGiveawayRoles(
      giveaway.id,
      'required',
      settings.requiredRoleIds.map((roleId) => ({ roleId })),
    );
  }
  if (!sameList(settings.blockedRoleIds, current.blockedRoleIds)) {
    await setGiveawayRoles(
      giveaway.id,
      'blocked',
      settings.blockedRoleIds.map((roleId) => ({ roleId })),
    );
  }
  // Set last, as setting the other kinds takes their roles off it
  if (bonusChanged || bonusIds.some((roleId) => currentRuleIds.includes(roleId) && !current.bonusRoles.some((role) => role.roleId === roleId))) {
    await setGiveawayRoles(giveaway.id, 'bonus', settings.bonusRoles);
  }
  if (JSON.stringify(settings.placePrizes) !== JSON.stringify(current.placePrizes)) await setPlacePrizes(giveaway.id, settings.placePrizes);

  // Everyone in a running giveaway gets their entries worked out again, as bonus roles decide them
  const tookBonus = current.bonusRoles.some(({ roleId }) => !bonusIds.includes(roleId));
  if (!isDraft && (bonusChanged || tookBonus)) refreshEntriesSoon(guild, giveaway.id);
  await settle(syncPost(guild, giveaway.id));
  return getGiveawayPage(access, giveaway.id);
}

/** Start a draft and post it. */
export async function startGiveawayHere(access: Access, giveawayId: string): Promise<GiveawayAnswer> {
  const { guild, member } = access;
  const giveaway = await load(guild, giveawayId);
  if (giveaway.status !== 'draft') throw new ApiError('outdated');
  const [{ giveawaysEnabled }, active] = await Promise.all([getFeatureSwitches(guild.id), countGiveaways(guild.id)]);
  if (!giveawaysEnabled) throw new ApiError('featureOff');
  if (active.active >= MAX_ACTIVE_GIVEAWAYS) throw new ApiError('limit');
  if (problemOf(guild, giveaway)) throw new ApiError('channel');
  if (isEndPassed(giveaway)) throw new ApiError('endPassed');
  const result = await publishDraft(guild, giveaway.id, member.id, guildTranslate(guild));
  if ('error' in result) {
    logger.debug(`Couldn't start giveaway ${giveaway.id} from the dashboard: ${result.error}`);
    throw new ApiError('postFailed');
  }
  return getGiveawayPage(access, giveaway.id);
}

/** End a running giveaway now and draw its winners. */
export async function endGiveawayHere(access: Access, giveawayId: string): Promise<GiveawayAnswer> {
  const { guild, member } = access;
  const giveaway = await load(guild, giveawayId);
  if (giveaway.status !== 'active') throw new ApiError('outdated');
  // Changed while the winners were drawn every time it was tried, or ended by someone else meanwhile
  if (!(await endGiveaway(guild, giveaway, member.id))) throw new ApiError('outdated');
  return getGiveawayPage(access, giveaway.id);
}

/** Cancel a running giveaway, so it ends without winners. */
export async function cancelGiveawayHere(access: Access, giveawayId: string): Promise<GiveawayAnswer> {
  const { guild, member } = access;
  const giveaway = await load(guild, giveawayId);
  if (!(await cancelGiveaway(giveaway.id))) throw new ApiError('outdated');
  await settle(syncPost(guild, giveaway.id));
  await removeOwnReaction(guild, giveaway);
  await logGiveaway(guild, 'giveawayCancelled', giveaway, member.id);
  return getGiveawayPage(access, giveaway.id);
}

/** Draw new winners in place of all of them, from everyone who entered and hasn't won it yet. */
export async function rerollGiveawayHere(access: Access, giveawayId: string): Promise<GiveawayAnswer> {
  const { guild, member } = access;
  const giveaway = await load(guild, giveawayId);
  if (giveaway.status !== 'ended') throw new ApiError('outdated');
  const current = (await getAllWinners(giveaway.id)).filter((winner) => !winner.replacedAt).map((winner) => winner.id);
  await rerollWinners(guild, giveaway, current, member.id);
  return getGiveawayPage(access, giveaway.id);
}

/** Delete a draft, or one that's over, with its post. A running one has to be ended or cancelled first, so nobody's entry disappears without a word. */
export async function removeGiveaway({ guild, member }: Access, giveawayId: string): Promise<null> {
  const giveaway = await load(guild, giveawayId);
  if (giveaway.status === 'active') throw new ApiError('outdated');
  // Not a draft's message, which only a reaction giveaway has, and the bot hasn't reacted to yet
  if (giveaway.status !== 'draft') await takeDownPost(guild, giveaway);
  await deleteGiveaway(guild.id, giveaway.id);
  if (giveaway.status !== 'draft') await logGiveaway(guild, 'giveawayDeleted', giveaway, member.id);
  return null;
}
