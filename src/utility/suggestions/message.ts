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
import { buttonIcon, textIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import type { IconName } from 'utility/icons';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { quote, shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/** Buttons on a suggestion. They find their suggestion by the message they're on, so they work however old it is. */
export const SUGGESTION_BUTTON_PREFIX = 'suggestion:';
export const SUGGESTION_BUTTON_ID = {
  up: `${SUGGESTION_BUTTON_PREFIX}up`,
  down: `${SUGGESTION_BUTTON_PREFIX}down`,
  manage: `${SUGGESTION_BUTTON_PREFIX}manage`,
} as const;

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

/** The vote buttons with their counts, and the button staff manage it with. */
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
