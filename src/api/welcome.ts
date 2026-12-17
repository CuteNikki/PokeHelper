import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { checkChannel, checkRoles } from 'api/checks';
import {
  asBoolean,
  asFields,
  asOneOf,
  asSnowflake,
  asText,
  asUniqueList,
  asWelcomeContentInput,
  buttonRolesOf,
  checkShownMessages,
  mapTexts,
  orNull,
  withButtonEmojis,
} from 'api/content';
import { asCard } from 'api/cards';
import { ApiError } from 'api/error';
import type { CustomMessageInfo, WelcomeAnswer, WelcomeCardAnswer, WelcomeMessageInput, WelcomeTestAnswer } from 'api/types';

import { getCustomMessages } from 'database/customMessages';
import { getJoinRoles, getOrCreateWelcomeMessages, type JoinRoleIds, saveWelcomeMessages, type WelcomeKind, type WelcomeMessages } from 'database/welcome';

import { CARD_OPTIONS, cardLine, type CardProblem, cardTexts } from 'utility/cards/card';
import { cardBannerOf } from 'utility/cards/message';
import { cardPresets } from 'utility/cards/presets';
import { cardWords } from 'utility/cards/words';
import { renderCard } from 'utility/cards/render';
import { needsBanner, resolveCard } from 'utility/cards/resolve';
import { DiscordLimits } from 'utility/discordLimits';
import { SECOND } from 'utility/duration';
import { guildTranslate } from 'utility/i18next';
import { takeBurst } from 'utility/rateLimit';
import { isEmptyContent } from 'utility/messages/content';
import { defaultWelcomeContent } from 'utility/welcome/content';
import { mentionsToNames, namesToMentions, usableEmojis } from 'utility/welcome/mentions';
import { DEFAULT_WELCOME_COLORS, placeholderValues, postWelcomeMessage, WELCOME_KINDS, welcomeChannelProblem } from 'utility/welcome/message';
import { ALL_PLACEHOLDERS, filledPlaceholders } from 'utility/welcome/placeholders';

/** Posting to try a message out: a few in a row, but not enough to flood a channel. */
const TEST_LIMIT = { uses: 3, window: 30 * SECOND };
/** How often someone's cards are drawn while they design one, which the designer asks for a moment after each change. */
const CARD_LIMIT = { uses: 60, window: 10 * SECOND };

/** Something for each of the two messages. */
const forKinds = <T>(valueOf: (kind: WelcomeKind) => T) => ({ welcome: valueOf('welcome'), leave: valueOf('leave') });

const VERSION_SEPARATOR = '_';
/** When both messages and the join roles were last changed, or 0 for join roles that aren't there yet. */
const versionOf = (messages: WelcomeMessages, joinRoles: JoinRoleIds & { updatedAt?: Date }) =>
  [...WELCOME_KINDS.map((kind) => messages[kind].updatedAt.getTime()), joinRoles.updatedAt?.getTime() ?? 0].join(VERSION_SEPARATOR);

function parseVersion(value: unknown): Record<WelcomeKind, Date> & { joinRoles: Date | null } {
  const times = asText(64)(value).split(VERSION_SEPARATOR).map(Number);
  const [welcome, leave, joinRoles] = times;
  if (times.length !== 3 || times.some((time) => !Number.isSafeInteger(time) || time < 0)) throw new ApiError('invalid');
  return { welcome: new Date(welcome!), leave: new Date(leave!), joinRoles: joinRoles ? new Date(joinRoles) : null };
}

const MAX_JOIN_ROLES = DiscordLimits.selectOptions;
const asRoleIds = asUniqueList(asSnowflake, MAX_JOIN_ROLES, (id) => id);

export const customMessagesOf = async (guild: Guild): Promise<CustomMessageInfo[]> =>
  (await getCustomMessages(guild.id)).map(({ id, name, published }) => ({ id, name, isPosted: published !== null && !isEmptyContent(published) }));

export async function getWelcome({ guild, member }: Access): Promise<WelcomeAnswer> {
  const [messages, joinRoles, customMessages] = await Promise.all([getOrCreateWelcomeMessages(guild.id), getJoinRoles(guild.id), customMessagesOf(guild)]);
  const t = guildTranslate(guild);
  // With all of them, so the level is looked up too
  const values = await placeholderValues(member, ALL_PLACEHOLDERS);

  return {
    messages: forKinds((kind) => {
      const { enabled, channelId, bots, content } = messages[kind];
      return { enabled, channelId, bots, content: mapTexts(content, mentionsToNames, guild) };
    }),
    joinRoles: { enabled: joinRoles.enabled, memberRoles: joinRoles.memberRoleIds, botRoles: joinRoles.botRoleIds },
    limits: { joinRoles: MAX_JOIN_ROLES },
    version: versionOf(messages, joinRoles),
    defaults: { text: forKinds((kind) => t(`welcome.defaults.${kind}`)), color: DEFAULT_WELCOME_COLORS, content: defaultWelcomeContent() },
    placeholders: filledPlaceholders(values, t),
    customMessages,
    // A card's words are the server's, as it's posted there
    cards: {
      presets: forKinds((kind) => cardPresets(cardWords(kind, t))),
      options: CARD_OPTIONS,
      newLine: cardLine({ text: '{user.name}', color: '#ffffff' }),
    },
    now: values.now,
  };
}

/** Content as the page sends it, with names turned into mentions and emoji checked against the server's. */
const contentOf = (value: unknown, guild: Guild) => withButtonEmojis(mapTexts(asWelcomeContentInput(value), namesToMentions, guild), usableEmojis(guild));

export async function saveWelcome(access: Access, body: unknown): Promise<WelcomeAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const loadedAt = parseVersion(input.version);
  const sent = asFields(input.messages);
  const [current, currentRoles, customMessages] = await Promise.all([getOrCreateWelcomeMessages(guild.id), getJoinRoles(guild.id), customMessagesOf(guild)]);

  const messages = forKinds((kind): WelcomeMessageInput => {
    const message = asFields(sent[kind]);
    const channelId = orNull(asSnowflake)(message.channelId);
    const content = contentOf(message.content, guild);
    checkChannel(guild, channelId, current[kind].channelId);
    checkRoles(access, buttonRolesOf(content), buttonRolesOf(current[kind].content));
    checkShownMessages(content, current[kind].content, customMessages);
    return { enabled: asBoolean(message.enabled), channelId, bots: asBoolean(message.bots), content };
  });

  const roles = asFields(input.joinRoles);
  const joinRoles = { enabled: asBoolean(roles.enabled), memberRoleIds: asRoleIds(roles.memberRoles), botRoleIds: asRoleIds(roles.botRoles) };
  checkRoles(access, joinRoles.memberRoleIds, currentRoles.memberRoleIds);
  checkRoles(access, joinRoles.botRoleIds, currentRoles.botRoleIds);

  if (!(await saveWelcomeMessages(guild.id, messages, joinRoles, loadedAt))) throw new ApiError('outdated');
  return getWelcome(access);
}

/** Post a message as it is on the page, saved or not, with whoever asks as the member and pinging nobody. */
export async function testWelcome(access: Access, body: unknown): Promise<WelcomeTestAnswer> {
  const { guild, member } = access;
  const input = asFields(body);
  const kind = asOneOf(WELCOME_KINDS)(input.kind);
  const content = contentOf(input.content, guild);
  const current = (await getOrCreateWelcomeMessages(guild.id))[kind].content;
  checkRoles(access, buttonRolesOf(content), buttonRolesOf(current));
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

/** A card as it is in the designer, drawn with whoever asks as the member, as a PNG they show right away. */
export async function drawWelcomeCard({ guild, member }: Access, body: unknown): Promise<WelcomeCardAnswer> {
  const card = asCard(asFields(body).card);
  if (takeBurst(`welcome-card:${guild.id}:${member.id}`, CARD_LIMIT) !== null) throw new ApiError('tooFast');
  const t = guildTranslate(guild);
  const values = await placeholderValues(member, cardTexts(card));
  const problems: CardProblem[] = [];
  const banner = needsBanner(card) ? await cardBannerOf(member.user) : null;
  const picture = await renderCard(resolveCard(card, values, t, banner), problems, 'webp');
  return { picture: `data:image/webp;base64,${picture.toString('base64')}`, problems: [...new Set(problems)] };
}
