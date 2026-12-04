import {
  ActionRowBuilder,
  bold,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  type PermissionsString,
  SeparatorBuilder,
  SeparatorSpacingSize,
  subtext,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';

import type { Suggestion, SuggestionStatus, SuggestionVotes } from 'database/suggestions';

import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber, HOUR } from 'utility/duration';
import { buttonIcon, textIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import type { IconName } from 'utility/icons';
import { buildPageRow, clampPage, type PageButton } from 'utility/pagination';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { quote, shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/** Buttons on a suggestion. They find their suggestion by the message they're on, so they work however old it is. */
export const SUGGESTION_BUTTON_PREFIX = 'suggestion:';
export const SUGGESTION_BUTTON_ID = {
  up: `${SUGGESTION_BUTTON_PREFIX}up`,
  down: `${SUGGESTION_BUTTON_PREFIX}down`,
  manage: `${SUGGESTION_BUTTON_PREFIX}manage`,
  votes: `${SUGGESTION_BUTTON_PREFIX}votes`,
} as const;
/**
 * Buttons of the list of who voted are `suggestion:voters:<suggestion>:<for|against>:<page>:<button>`, with the page they lead to, counted
 * from 0, and which button it is, as several can lead to the same page and Discord refuses buttons with the same ID. They're on a reply
 * only staff see, not the post, so they carry the suggestion's ID.
 */
export const SUGGESTION_VOTERS_PREFIX = `${SUGGESTION_BUTTON_PREFIX}voters:`;
/** People on a page of who voted, like the text leaderboard. */
const VOTERS_PAGE_SIZE = 10;

/** A side of the votes, as the list of who voted shows one at a time. */
export type VoteSide = 'for' | 'against';

/** The custom ID of a button of the list of who voted, leading to a side and page. */
export const votersCustomId = (suggestionId: string, side: VoteSide, page: number, button: PageButton | 'switch') =>
  `${SUGGESTION_VOTERS_PREFIX}${suggestionId}:${side}:${page}:${button}`;

/** The suggestion, side and page a button of the list of who voted leads to, or null if it isn't one. */
export function parseVotersCustomId(customId: string): { suggestionId: string; side: VoteSide; page: number } | null {
  if (!customId.startsWith(SUGGESTION_VOTERS_PREFIX)) return null;
  const [suggestionId, side, page] = customId.slice(SUGGESTION_VOTERS_PREFIX.length).split(':');
  if (!suggestionId || (side !== 'for' && side !== 'against')) return null;
  return { suggestionId, side, page: Number(page) || 0 };
}

/** The most characters of a suggestion, short enough to read at a glance and to fit in a message with its reason. */
export const MAX_SUGGESTION_LENGTH = 1000;
/** The most characters of the reason staff give for a status. */
export const MAX_REASON_LENGTH = 500;
/** The most characters of a thread's name. */
const THREAD_NAME_LENGTH = 100;

/** The permissions the bot needs in the suggestion channel to post suggestions, and with threads, to start one on each. */
export const suggestionChannelPermissions = (threads: boolean): PermissionsString[] => [
  'ViewChannel',
  'SendMessages',
  ...(threads ? (['CreatePublicThreads', 'SendMessagesInThreads'] as const) : []),
];

/** The limits on how many suggestions a member can make, and the time frames they count in. */
export const SUGGESTION_LIMITS = [1, 2, 3, 5, 10];
export const SUGGESTION_LIMIT_HOURS = [1, 6, 12, 24, 72, 168];

/**
 * When someone who made suggestions at these times, oldest first, can make the next one under a limit, or null if they can now.
 * Each one counts until the time frame after it is over, so the oldest one in it frees the next.
 */
export function nextSuggestionAt(times: Date[], limit: { count: number | null; hours: number }, now = Date.now()): Date | null {
  if (limit.count === null) return null;
  const window = limit.hours * HOUR;
  const counted = times.filter((at) => now - at.getTime() < window);
  if (counted.length < limit.count) return null;
  return new Date(counted[counted.length - limit.count]!.getTime() + window);
}

/** Every status, in the order staff pick from. */
export const SUGGESTION_STATUSES: SuggestionStatus[] = ['pending', 'approved', 'planned', 'implemented', 'denied'];

/** The color of a suggestion's post by its status. */
export const STATUS_COLORS: Record<SuggestionStatus, number> = {
  pending: ThemeColors.info,
  approved: ThemeColors.success,
  planned: ThemeColors.warning,
  implemented: ThemeColors.success,
  denied: ThemeColors.error,
};

/** The icon of each status, in the post and where staff pick one. */
export const STATUS_ICONS: Record<SuggestionStatus, IconName> = {
  pending: 'hourglass',
  approved: 'check',
  planned: 'calendar',
  implemented: 'sparkles',
  denied: 'x',
};

/** Whether people can still vote on a suggestion with this status. Denied and implemented ones are decided. */
export const isVotingOpen = (status: SuggestionStatus) => status !== 'denied' && status !== 'implemented';

/** The name of a suggestion's thread: its number and how it starts. */
export const suggestionThreadName = (suggestion: Pick<Suggestion, 'number' | 'text'>) =>
  shorten(`#${suggestion.number} ${suggestion.text.replace(/\s+/g, ' ')}`, THREAD_NAME_LENGTH);

/** The vote buttons with their counts, and the buttons staff see who voted and manage it with. */
function buildButtons(suggestion: Suggestion, votes: SuggestionVotes, t: Translate) {
  const open = isVotingOpen(suggestion.status);
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(SUGGESTION_BUTTON_ID.up)
      .setLabel(String(votes.up))
      .setEmoji(buttonIcon('thumbs-up'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!open),
    new ButtonBuilder()
      .setCustomId(SUGGESTION_BUTTON_ID.down)
      .setLabel(String(votes.down))
      .setEmoji(buttonIcon('thumbs-down'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!open),
    new ButtonBuilder()
      .setCustomId(SUGGESTION_BUTTON_ID.votes)
      .setLabel(t('suggestions.post.votes'))
      .setEmoji(buttonIcon('users'))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(SUGGESTION_BUTTON_ID.manage)
      .setLabel(t('suggestions.post.manage'))
      .setEmoji(buttonIcon('settings'))
      .setStyle(ButtonStyle.Secondary),
  );
}

/** What staff decided, with who and why. Null while it's pending. */
function statusText(suggestion: Suggestion, t: Translate): string | null {
  if (suggestion.status === 'pending') return null;
  const heading = t('suggestions.post.status', { status: t(`suggestions.status.${suggestion.status}`), statusIcon: textIcon(STATUS_ICONS[suggestion.status]) });
  const by = suggestion.statusById ? subtext(t('suggestions.post.statusBy', { user: userMention(suggestion.statusById) })) : null;
  const reason = suggestion.reason ? quote(shorten(suggestion.reason, MAX_REASON_LENGTH)) : null;
  return [bold(heading), reason, by].filter(Boolean).join('\n');
}

/**
 * A suggestion's post: its number, what was suggested, by whom unless it's anonymous, its status and the buttons. It's public, so pass
 * the server's language. Mentions never ping, as the post is edited with every vote.
 */
export function buildSuggestionMessage(suggestion: Suggestion, votes: SuggestionVotes, t: Translate): ResponsePayload {
  const author = suggestion.anonymous ? t('suggestions.post.anonymous') : t('suggestions.post.author', { user: userMention(suggestion.authorId) });
  const footer = subtext(`${author} · ${time(suggestion.createdAt, TimestampStyles.RelativeTime)}`);
  const status = statusText(suggestion, t);

  const container = new ContainerBuilder()
    .setAccentColor(STATUS_COLORS[suggestion.status])
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(t('suggestions.post.title', { number: suggestion.number })),
      new TextDisplayBuilder().setContent(shorten(suggestion.text, MAX_SUGGESTION_LENGTH)),
      new TextDisplayBuilder().setContent(footer),
    );
  if (status) {
    container
      .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(status));
  }
  container.addActionRowComponents(buildButtons(suggestion, votes, t));
  return quietMessageOf(container);
}

/** The DM an author gets when staff change the status of their suggestion, with a link to it. In the server's language. */
export function buildStatusDm(suggestion: Suggestion, serverName: string, messageUrl: string | null, t: Translate): ResponsePayload {
  const lines = [
    t('suggestions.dm.title', { number: suggestion.number, server: serverName }),
    t('suggestions.dm.status', { status: t(`suggestions.status.${suggestion.status}`), statusIcon: textIcon(STATUS_ICONS[suggestion.status]) }),
    suggestion.reason ? quote(shorten(suggestion.reason, MAX_REASON_LENGTH)) : null,
  ];
  const container = new ContainerBuilder()
    .setAccentColor(STATUS_COLORS[suggestion.status])
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(lines.filter(Boolean).join('\n')),
      new TextDisplayBuilder().setContent(quote(shorten(suggestion.text, MAX_SUGGESTION_LENGTH))),
    );
  if (messageUrl) {
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(messageUrl).setLabel(t('suggestions.dm.jump').slice(0, DiscordLimits.buttonLabelLength)),
      ),
    );
  }
  return quietMessageOf(container);
}

/**
 * Who voted on one side of a suggestion, a page at a time as a numbered list with when, like the text leaderboard, for staff only.
 * Pages are counted from 0. A button switches to the other side. The names are mentions to see who they are, which never ping anyone.
 */
export function buildVoterList(
  suggestion: Pick<Suggestion, 'id' | 'number'>,
  side: VoteSide,
  voters: { userId: string; updatedAt: Date }[],
  votes: SuggestionVotes,
  requested: number,
  t: Translate,
): ResponsePayload {
  const { page, pages } = clampPage(requested, voters.length, VOTERS_PAGE_SIZE);
  const lines = voters.slice(page * VOTERS_PAGE_SIZE, (page + 1) * VOTERS_PAGE_SIZE).map((voter, index) =>
    t('suggestions.votes.entry', {
      position: formatNumber(page * VOTERS_PAGE_SIZE + index + 1, t),
      user: userMention(voter.userId),
      when: time(voter.updatedAt, TimestampStyles.RelativeTime),
    }),
  );
  const other: VoteSide = side === 'for' ? 'against' : 'for';
  const counts: Record<VoteSide, number> = { for: votes.up, against: votes.down };

  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(t(`suggestions.votes.title.${side}`, { number: suggestion.number, count: counts[side] })),
      new TextDisplayBuilder().setContent(lines.join('\n') || t(`suggestions.votes.nobody.${side}`)),
    );
  // Always shown, so the list keeps its place when switching sides
  const customId = (button: PageButton, target: number) => votersCustomId(suggestion.id, side, target, button);
  container.addActionRowComponents(
    buildPageRow(page, pages, customId, t, { goto: false }),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(votersCustomId(suggestion.id, other, 0, 'switch'))
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(buttonIcon(other === 'for' ? 'thumbs-up' : 'thumbs-down'))
        .setLabel(t(`suggestions.votes.show.${other}`, { count: counts[other] })),
    ),
  );
  return quietMessageOf(container);
}
