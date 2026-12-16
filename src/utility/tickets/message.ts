import { ActionRowBuilder, bold, ButtonBuilder, ButtonStyle, type GuildMember, TextDisplayBuilder } from 'discord.js';

import type { TicketAnswer, TicketType } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { buildCustomMessage } from 'utility/messages/build';
import { replaceBoxes, withoutSlot } from 'utility/messages/content';
import type { ResponsePayload } from 'utility/response';
import { quote, shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';
import { ANSWER_ROOM, TICKET_MESSAGE_ID, ticketContentOf, ticketDefaultTexts } from 'utility/tickets/content';
import { fillContent, templatesOf } from 'utility/welcome/content';
import { placeholderValues } from 'utility/welcome/message';

/** Custom IDs of the buttons in tickets. They find their ticket by the channel they're used in. */
export const TICKET_BUTTON_ID = {
  close: 'ticket:close',
  claim: 'ticket:claim',
  reopen: 'ticket:reopen',
  delete: 'ticket:delete',
  /** Followed by the ticket's ID, as it's asked in a confirmation only whoever clicked delete sees. */
  confirmDelete: 'ticket:confirm-delete:',
} as const;

/** The most characters of an answer, short enough that all 5 and some text of the message's own fit in it. */
export const MAX_ANSWER_LENGTH = 500;

const BETWEEN_ANSWERS = '\n\n';

/** The questions with what was answered, each as a heading with its answer quoted under it, which makes one with many lines longer. */
const formatAnswers = (answers: TicketAnswer[]) =>
  answers.map((entry) => shorten(`${bold(entry.question)}\n${quote(entry.answer)}`, ANSWER_ROOM - BETWEEN_ANSWERS.length)).join(BETWEEN_ANSWERS);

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
 * The first message of a ticket, as the type has it, with the answers and the buttons in it. It's public, so pass the server's language.
 * Only whoever opened it is pinged, and the staff roles if the type says so.
 */
export async function buildTicketOpeningMessage(
  member: GuildMember,
  type: Pick<TicketType, 'id' | 'name' | 'message' | 'staffRoleIds' | 'pingStaff'>,
  number: number,
  answers: TicketAnswer[],
  t: Translate,
): Promise<ResponsePayload> {
  const staffRoleIds = type.staffRoleIds.filter((id) => member.guild.roles.cache.has(id));
  const texts = ticketDefaultTexts(t);
  const defaultText = (id: string) => texts[id] ?? '';
  const content = answers.length > 0 ? ticketContentOf(type) : withoutSlot(ticketContentOf(type), 'ticketAnswers');
  const values = { ...(await placeholderValues(member, templatesOf(content, defaultText))), ticket: { number, type: type.name, staffRoleIds } };

  // Placeholders can make the texts longer than they were typed, so they get what the answers leave of the message's limit
  const answersText = formatAnswers(answers);
  const filled = fillContent(content, defaultText, values, t, DiscordLimits.messageTextLength - answersText.length).content;
  const payload = buildCustomMessage(
    `${TICKET_MESSAGE_ID.type}${type.id}`,
    replaceBoxes(filled, (box) => ({ ...box, color: box.color ?? ThemeColors.info })),
    new Map(),
    false,
    { ticketAnswers: answersText ? [new TextDisplayBuilder().setContent(answersText)] : [], ticketButtons: [openTicketButtons(t)] },
  );
  return { ...payload, allowedMentions: { users: [member.id], roles: type.pingStaff ? staffRoleIds : [] } };
}
