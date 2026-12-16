import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import {
  asBoolean,
  asFields,
  asOneOf,
  asSnowflake,
  asText,
  asWelcomeContentInput,
  checkShownMessages,
  orNull,
  welcomeButtonsOf,
  withButtonEmojis,
} from 'api/content';
import { ApiError } from 'api/error';
import type { CustomMessageInfo, WelcomeAnswer, WelcomeContent, WelcomeMessageInput, WelcomeTestAnswer } from 'api/types';

import { getCustomMessages } from 'database/customMessages';
import { getOrCreateWelcomeMessages, saveWelcomeMessages, type WelcomeKind, type WelcomeMessages } from 'database/welcome';

import { SECOND } from 'utility/duration';
import { guildTranslate } from 'utility/i18next';
import { takeBurst } from 'utility/rateLimit';
import { roleRefusal } from 'utility/settings';
import { isEmptyContent, mapBlocks } from 'utility/messages/content';
import { defaultWelcomeContent } from 'utility/welcome/content';
import { mentionsToNames, type MentionTargets, mentionTargets, namesToMentions } from 'utility/welcome/mentions';
import { DEFAULT_WELCOME_COLORS, placeholderValues, postWelcomeMessage, WELCOME_KINDS, welcomeChannelProblem } from 'utility/welcome/message';
import { filledStyles, PLACEHOLDER_NAMES } from 'utility/welcome/placeholders';

/** Posting to try a message out: a few in a row, but not enough to flood a channel. */
const TEST_LIMIT = { uses: 3, window: 30 * SECOND };

/** Something for each of the two messages. */
const forKinds = <T>(valueOf: (kind: WelcomeKind) => T) => ({ welcome: valueOf('welcome'), leave: valueOf('leave') });

/** Change every text of the content, like between mentions and names. */
const mapTexts = (content: WelcomeContent, change: (text: string, targets: MentionTargets) => string, guild: Guild): WelcomeContent => {
  const targets = mentionTargets(guild);
  return mapBlocks(content, (block) => [block.type === 'text' && block.text !== null ? { ...block, text: change(block.text, targets) } : block]);
};

const VERSION_SEPARATOR = '_';
const versionOf = (messages: WelcomeMessages) => WELCOME_KINDS.map((kind) => messages[kind].updatedAt.getTime()).join(VERSION_SEPARATOR);

function parseVersion(value: unknown): Record<WelcomeKind, Date> {
  const dates = asText(64)(value)
    .split(VERSION_SEPARATOR)
    .map((time) => new Date(Number(time)));
  const [welcome, leave] = dates;
  if (!welcome || !leave || dates.some((date) => Number.isNaN(date.getTime()))) throw new ApiError('invalid');
  return { welcome, leave };
}

const customMessagesOf = async (guild: Guild): Promise<CustomMessageInfo[]> =>
  (await getCustomMessages(guild.id)).map(({ id, name, published }) => ({ id, name, isPosted: published !== null && !isEmptyContent(published) }));

export async function getWelcome({ guild, member }: Access): Promise<WelcomeAnswer> {
  const [messages, customMessages] = await Promise.all([getOrCreateWelcomeMessages(guild.id), customMessagesOf(guild)]);
  const t = guildTranslate(guild);
  // With all of them, so the level is looked up too
  const values = await placeholderValues(
    member,
    PLACEHOLDER_NAMES.map((name) => `{${name}}`),
  );

  return {
    messages: forKinds((kind) => {
      const { enabled, channelId, bots, content } = messages[kind];
      return { enabled, channelId, bots, content: mapTexts(content, mentionsToNames, guild) };
    }),
    version: versionOf(messages),
    defaults: { text: forKinds((kind) => t(`welcome.defaults.${kind}`)), color: DEFAULT_WELCOME_COLORS, content: defaultWelcomeContent() },
    placeholders: Object.fromEntries(PLACEHOLDER_NAMES.map((name) => [name, filledStyles(name, values, t)])),
    customMessages,
    now: values.now,
  };
}

/** Refuse a channel the bot can't post in. One that was already picked stays, as it may only be gone or closed for a while. */
function checkChannel(guild: Guild, channelId: string | null, current: string | null) {
  if (channelId === null || channelId === current) return;
  if (welcomeChannelProblem(guild, channelId).problem !== null) throw new ApiError('channel');
}

/** Content as the page sends it, with names turned into mentions and emoji checked against the server's. */
const contentOf = (value: unknown, guild: Guild) =>
  withButtonEmojis(mapTexts(asWelcomeContentInput(value), namesToMentions, guild), guild.emojis.cache.values());

/** Refuse roles the bot or whoever asks can't give, besides the ones that were already there. */
function checkRoles({ guild, member }: Access, content: WelcomeContent, current: WelcomeContent) {
  const rolesOf = (from: WelcomeContent) => welcomeButtonsOf(from).flatMap(({ action }) => (action.type === 'role' ? [action.roleId] : []));
  const known = new Set(rolesOf(current));
  const isRefused = (roleId: string) => !guild.roles.cache.has(roleId) || roleRefusal(guild, roleId, member, guildTranslate(guild)) !== null;
  if (rolesOf(content).some((roleId) => !known.has(roleId) && isRefused(roleId))) throw new ApiError('role');
}

export async function saveWelcome(access: Access, body: unknown): Promise<WelcomeAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const loadedAt = parseVersion(input.version);
  const sent = asFields(input.messages);
  const [current, customMessages] = await Promise.all([getOrCreateWelcomeMessages(guild.id), customMessagesOf(guild)]);

  const messages = forKinds((kind): WelcomeMessageInput => {
    const message = asFields(sent[kind]);
    const channelId = orNull(asSnowflake)(message.channelId);
    const content = contentOf(message.content, guild);
    checkChannel(guild, channelId, current[kind].channelId);
    checkRoles(access, content, current[kind].content);
    checkShownMessages(content, current[kind].content, customMessages);
    return { enabled: asBoolean(message.enabled), channelId, bots: asBoolean(message.bots), content };
  });

  if (!(await saveWelcomeMessages(guild.id, messages, loadedAt))) throw new ApiError('outdated');
  return getWelcome(access);
}

/** Post a message as it is on the page, saved or not, with whoever asks as the member and pinging nobody. */
export async function testWelcome(access: Access, body: unknown): Promise<WelcomeTestAnswer> {
  const { guild, member } = access;
  const input = asFields(body);
  const kind = asOneOf(WELCOME_KINDS)(input.kind);
  const content = contentOf(input.content, guild);
  const current = (await getOrCreateWelcomeMessages(guild.id))[kind].content;
  checkRoles(access, content, current);
  checkShownMessages(content, current, await customMessagesOf(guild));

  const target = welcomeChannelProblem(guild, orNull(asSnowflake)(input.channelId));
  if (target.problem !== null) throw new ApiError(target.problem === 'noChannel' ? 'noChannel' : 'channel');
  // They may not be able to write there themselves, which posting through the bot mustn't get around
  if (!guild.channels.cache.get(target.channel.id)?.permissionsFor(member).has(['ViewChannel', 'SendMessages'])) throw new ApiError('channel');
  if (takeBurst(`welcome-test:${guild.id}:${member.id}`, TEST_LIMIT) !== null) throw new ApiError('tooFast');

  const message = await postWelcomeMessage(target.channel, member, kind, content, { parse: [] });
  if (!message) throw new ApiError('postFailed');
  return { url: message.url };
}
