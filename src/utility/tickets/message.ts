import {
  ActionRowBuilder,
  bold,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  type GuildMember,
  roleMention,
  SeparatorBuilder,
  SeparatorSpacingSize,
  subtext,
  TextDisplayBuilder,
  userMention,
} from 'discord.js';

import type { TicketAnswer, TicketType } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { messageOf, type ResponsePayload } from 'utility/response';
import { quote, shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';
import { placeholderValues } from 'utility/welcome/message';
import { fillPlaceholders } from 'utility/welcome/placeholders';

/** Custom IDs of the buttons in tickets. They find their ticket by the channel they're used in. */
export const TICKET_BUTTON_ID = {
  close: 'ticket:close',
  claim: 'ticket:claim',
  reopen: 'ticket:reopen',
  delete: 'ticket:delete',
  /** Followed by the ticket's ID, as it's asked in a confirmation only whoever clicked delete sees. */
  confirmDelete: 'ticket:confirm-delete:',
} as const;

/** The most characters of an answer, short enough that all 5 and the opening text fit in one message. */
export const MAX_ANSWER_LENGTH = 500;

/** The questions with what was answered, each as a heading with its answer quoted under it. */
const formatAnswers = (answers: TicketAnswer[]) =>
  answers.map((entry) => `${bold(entry.question)}\n${quote(shorten(entry.answer, MAX_ANSWER_LENGTH))}`).join('\n\n');

/** The buttons of an open ticket. */
export const openTicketButtons = (t: Translate) =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(TICKET_BUTTON_ID.close).setLabel(t('tickets.buttons.close')).setEmoji(buttonIcon('lock')).setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(TICKET_BUTTON_ID.claim).setLabel(t('tickets.buttons.claim')).setEmoji(buttonIcon('hand')).setStyle(ButtonStyle.Secondary),
  );

/** The buttons of a closed ticket. */
export const closedTicketButtons = (t: Translate) =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(TICKET_BUTTON_ID.reopen)
      .setLabel(t('tickets.buttons.reopen'))
      .setEmoji(buttonIcon('lock-open'))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(TICKET_BUTTON_ID.delete).setLabel(t('tickets.buttons.delete')).setEmoji(buttonIcon('trash-2')).setStyle(ButtonStyle.Danger),
  );

/**
 * The first message of a ticket: who it's for and which staff, the type's opening text, the answers and the buttons. It's public, so
 * pass the server's language. Only whoever opened it is pinged, and the staff roles if the type says so.
 */
export async function buildTicketOpeningMessage(
  member: GuildMember,
  type: Pick<TicketType, 'name' | 'openingText' | 'staffRoleIds' | 'pingStaff'>,
  number: number,
  answers: TicketAnswer[],
  t: Translate,
): Promise<ResponsePayload> {
  const staff = type.staffRoleIds.filter((id) => member.guild.roles.cache.has(id));
  const mentions = [userMention(member.id), ...staff.map((id) => roleMention(id))].join(' ');
  const footer = subtext(t('tickets.message.footer', { number, type: type.name }));
  const answersText = formatAnswers(answers);

  const template = type.openingText ?? t('tickets.defaults.openingText');
  const values = await placeholderValues(member, [template]);
  // A text that only had placeholders without a value would be empty, which Discord refuses
  const filled = fillPlaceholders(template, values, t).text.trim() || fillPlaceholders(t('tickets.defaults.openingText'), values, t).text;
  // Placeholders can make the text longer than it was typed, so it gets what's left of the message's limit
  const room = DiscordLimits.messageTextLength - mentions.length - footer.length - answersText.length;
  const text = shorten(filled, room);

  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(mentions), new TextDisplayBuilder().setContent(text));
  if (answersText) {
    container
      .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(answersText));
  }
  container
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(footer))
    .addActionRowComponents(openTicketButtons(t));

  return { ...messageOf(container), allowedMentions: { users: [member.id], roles: type.pingStaff ? staff : [] } };
}
