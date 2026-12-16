import { subtext } from 'discord.js';

import type { SlotContent, SlotName } from 'api/types';

import type { TicketPanel, TicketType } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import { asSlotContent, dividerOf, HEAD_TEXT_ID, headDefaultTexts, inBox, slotOf, textOf } from 'utility/messages/slots';

/** What the first message of a ticket has to have: the answers to its questions, and the buttons to close and claim it. */
export const TICKET_SLOTS: readonly SlotName[] = ['ticketAnswers', 'ticketButtons'];
/** What a panel has to have: the types that tickets are opened with. */
export const PANEL_SLOTS: readonly SlotName[] = ['ticketTypes'];

/** The texts of a ticket's default message with words, which are in the server's language while they're null. */
export const TICKET_TEXT_ID = { opening: 'opening', footer: 'footer' } as const;

/** What the buttons of these messages have in their custom IDs in place of a custom message's ID, followed by the type's or panel's. */
export const TICKET_MESSAGE_ID = { type: 'ticket-', panel: 'ticketpanel-' } as const;

/** How much of a message's length an answer can take, with its question and the space around it. */
export const ANSWER_ROOM = 560;
/** How long the texts of a ticket's first message can be together, so the answers to all questions still fit. */
export const ticketTextLength = (questions: number) => DiscordLimits.messageTextLength - questions * ANSWER_ROOM;

/** The first message of a ticket while it wasn't changed: who it's for and which staff, the opening text, the answers and the buttons. */
export const defaultTicketContent = (): SlotContent =>
  inBox([
    textOf('mentions', '{user} {ticket.staff}'),
    textOf(TICKET_TEXT_ID.opening),
    dividerOf('answersDivider'),
    slotOf('ticketAnswers'),
    dividerOf('footerDivider'),
    textOf(TICKET_TEXT_ID.footer),
    slotOf('ticketButtons'),
  ]);

export const defaultPanelContent = (): SlotContent => inBox([textOf(HEAD_TEXT_ID.title), textOf(HEAD_TEXT_ID.description), slotOf('ticketTypes')]);

/** What the texts that weren't changed say, by their IDs. */
export const ticketDefaultTexts = (t: Translate): Record<string, string> => ({
  [TICKET_TEXT_ID.opening]: t('tickets.defaults.openingText'),
  [TICKET_TEXT_ID.footer]: subtext(t('tickets.message.footer', { number: '{ticket.number}', type: '{ticket.type}' })),
});

export const panelDefaultTexts = (t: Translate) => headDefaultTexts(t, 'tickets.panel');

export const ticketContentOf = ({ message }: Pick<TicketType, 'message'>) => asSlotContent(message, TICKET_SLOTS, defaultTicketContent);
export const panelContentOf = ({ message }: Pick<TicketPanel, 'message'>) => asSlotContent(message, PANEL_SLOTS, defaultPanelContent);
