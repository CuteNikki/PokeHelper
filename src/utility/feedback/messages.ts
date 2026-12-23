import { ButtonBuilder, ButtonStyle, escapeMarkdown, type Guild, userMention } from 'discord.js';

import type { Feedback, FeedbackStatus } from 'database/feedback';

import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { dividedMessage, linkButton } from 'utility/response';
import { feedbackPageUrl, myFeedbackUrl } from 'utility/site';
import { quote, shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/** The DMs about bug reports and feature requests: to the bot's developers about new ones, and to whoever wrote one about answers. */

const FEEDBACK_ID_PREFIX = 'feedback:';
export const FEEDBACK_ID = {
  /** What all of its buttons and popups start with. */
  prefix: FEEDBACK_ID_PREFIX,
  /** The popup a new one is written in. */
  form: `${FEEDBACK_ID_PREFIX}new`,
  /** The buttons that open the popup to answer, and the popup itself, followed by the report's ID: for whoever wrote it, and the developers. */
  reply: `${FEEDBACK_ID_PREFIX}reply:`,
  answer: `${FEEDBACK_ID_PREFIX}answer:`,
} as const;

/** The most characters of what's quoted, as a message holds 4000, and formatting that's escaped makes a text longer. */
const MAX_QUOTE = 3000;
const quoted = (text: string) => shorten(quote(text), MAX_QUOTE);

const STATUS_COLORS: Record<FeedbackStatus, number> = {
  open: ThemeColors.info,
  accepted: ThemeColors.info,
  done: ThemeColors.success,
  declined: ThemeColors.warning,
};

const writeButton = (customId: string, label: string) =>
  new ButtonBuilder().setCustomId(customId).setStyle(ButtonStyle.Secondary).setEmoji(buttonIcon('message-square-text')).setLabel(label);

/** To the developers: a new report, with where it was sent from. */
export const buildNewFeedback = ({ id, number, kind, authorId, title, text, website }: Feedback, guild: Guild | null, t: Translate) =>
  dividedMessage(
    ThemeColors.info,
    [
      [
        t(`feedback.new.title.${kind}`),
        t('feedback.number', { number }),
        t('feedback.new.from', { user: userMention(authorId) }),
        ...(guild ? [t('feedback.new.server', { server: escapeMarkdown(guild.name) })] : []),
        ...(website ? [t('feedback.new.website')] : []),
      ].join('\n'),
      [t('feedback.about', { title: escapeMarkdown(title) }), quoted(escapeMarkdown(text))].join('\n'),
    ],
    [writeButton(`${FEEDBACK_ID.answer}${id}`, t('feedback.answer')), linkButton(t('feedback.open'), feedbackPageUrl(id))],
  );

/** To the developers: whoever wrote a report wrote something about it since. */
export const buildFeedbackReply = ({ id, number, kind, authorId, title }: Feedback, text: string, t: Translate) =>
  dividedMessage(
    ThemeColors.info,
    [
      [
        t(`feedback.replied.${kind}`),
        t('feedback.number', { number }),
        t('feedback.new.from', { user: userMention(authorId) }),
        t('feedback.about', { title: escapeMarkdown(title) }),
      ].join('\n'),
      quoted(escapeMarkdown(text)),
    ],
    [writeButton(`${FEEDBACK_ID.answer}${id}`, t('feedback.answer')), linkButton(t('feedback.open'), feedbackPageUrl(id))],
  );

/** To whoever wrote a report: what the developers answered, if they did, and its status. */
export const buildFeedbackAnswer = ({ id, number, kind, status, title }: Feedback, text: string | null, t: Translate) =>
  dividedMessage(
    STATUS_COLORS[status],
    [
      [
        t(`feedback.${text === null ? 'updated' : 'answered'}.${kind}`),
        t('feedback.number', { number }),
        t('feedback.about', { title: escapeMarkdown(title) }),
        t('feedback.status', { status: t(`feedback.statuses.${kind}.${status}`) }),
      ].join('\n'),
      ...(text === null ? [] : [quoted(text)]),
    ],
    [writeButton(`${FEEDBACK_ID.reply}${id}`, t('feedback.answer')), linkButton(t('feedback.open'), myFeedbackUrl(id))],
  );

/** To whoever just sent a report, only for them. */
export const buildFeedbackSent = ({ id, number, kind }: Feedback, t: Translate) =>
  dividedMessage(
    ThemeColors.success,
    [[t(`feedback.sent.${kind}`), t('feedback.number', { number })].join('\n'), t('feedback.sent.hint')],
    [linkButton(t('feedback.open'), myFeedbackUrl(id))],
  );
