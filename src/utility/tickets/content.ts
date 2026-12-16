import { subtext } from 'discord.js';

import { welcomeButtonsOf } from 'api/content';
import type { SlotBlock, SlotName, TicketContent, WelcomeBlock, WelcomeText } from 'api/types';

import type { TicketPanel, TicketType } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import { type BlockOf, findBlock, mapBlocks, type MessageButton, replaceBlock, withSlots } from 'utility/messages/content';

/** What the first message of a ticket has to have: the answers to its questions, and the buttons to close and claim it. */
export const TICKET_SLOTS: readonly SlotName[] = ['ticketAnswers', 'ticketButtons'];
/** What a panel has to have: the types that tickets are opened with. */
export const PANEL_SLOTS: readonly SlotName[] = ['ticketTypes'];

/** The texts of the default messages with words, which are in the server's language while they're null. */
export const TICKET_TEXT_ID = { opening: 'opening', footer: 'footer' } as const;
export const PANEL_TEXT_ID = { title: 'title', description: 'description' } as const;

/** What the buttons of these messages have in their custom IDs in place of a custom message's ID, followed by the type's or panel's. */
export const TICKET_MESSAGE_ID = { type: 'ticket-', panel: 'ticketpanel-' } as const;

/** How much of a message's length an answer can take, with its question and the space around it. */
export const ANSWER_ROOM = 560;
/** How long the texts of a ticket's first message can be together, so the answers to all questions still fit. */
export const ticketTextLength = (questions: number) => DiscordLimits.messageTextLength - questions * ANSWER_ROOM;

const text = (id: string, written: string | null = null): WelcomeText => ({ id, type: 'text', text: written, accessory: null });
const divider = (id: string): BlockOf<'divider'> => ({ id, type: 'divider', line: true, spacing: 'small' });
const slot = (name: SlotName): SlotBlock => ({ id: name, type: 'slot', slot: name });
const inBox = (blocks: (WelcomeText | BlockOf<'divider'> | SlotBlock)[]): TicketContent => ({
  parts: [{ id: 'box', type: 'box', color: null, spoiler: false, blocks }],
});

/** The first message of a ticket while it wasn't changed: who it's for and which staff, the opening text, the answers and the buttons. */
export const defaultTicketContent = (): TicketContent =>
  inBox([
    text('mentions', '{user} {ticket.staff}'),
    text(TICKET_TEXT_ID.opening),
    divider('answersDivider'),
    slot('ticketAnswers'),
    divider('footerDivider'),
    text(TICKET_TEXT_ID.footer),
    slot('ticketButtons'),
  ]);

export const defaultPanelContent = (): TicketContent => inBox([text(PANEL_TEXT_ID.title), text(PANEL_TEXT_ID.description), slot('ticketTypes')]);

/** What the texts that weren't changed say, by their IDs. */
export const ticketDefaultTexts = (t: Translate): Record<string, string> => ({
  [TICKET_TEXT_ID.opening]: t('tickets.defaults.openingText'),
  [TICKET_TEXT_ID.footer]: subtext(t('tickets.message.footer', { number: '{ticket.number}', type: '{ticket.type}' })),
});

export const panelDefaultTexts = (t: Translate): Record<string, string> => ({
  [PANEL_TEXT_ID.title]: asTitle(t('tickets.panel.title')),
  [PANEL_TEXT_ID.description]: t('tickets.panel.description'),
});

/** Content as it's stored, with everything it has to have, or the default message for none or anything that isn't content. */
function asTicketContent(value: unknown, slots: readonly SlotName[], fallback: () => TicketContent): TicketContent {
  const parts = (value as Partial<TicketContent> | null)?.parts;
  return Array.isArray(parts) ? withSlots({ parts }, slots) : fallback();
}

export const ticketContentOf = ({ message }: Pick<TicketType, 'message'>) => asTicketContent(message, TICKET_SLOTS, defaultTicketContent);
export const panelContentOf = ({ message }: Pick<TicketPanel, 'message'>) => asTicketContent(message, PANEL_SLOTS, defaultPanelContent);

// What the settings in Discord change, which is only the words of the default messages

const TITLE_MARK = '### ';
const asTitle = (title: string) => `${TITLE_MARK}${title}`;

/** A text that can be changed in Discord, or null when it isn't in the message anymore or got too long for the popup. */
export function simpleText(content: TicketContent, id: string, maxLength: number): { text: string | null } | null {
  const block = findBlock(content, id)?.block;
  if (block?.type !== 'text' || (block.text !== null && block.text.length > maxLength)) return null;
  return { text: block.text };
}

/** The title without what makes it one, or null when it's more than a title by now. */
export function simpleTitle(content: TicketContent, maxLength: number): { text: string | null } | null {
  const title = simpleText(content, PANEL_TEXT_ID.title, maxLength + TITLE_MARK.length);
  if (!title || title.text === null) return title;
  return title.text.startsWith(TITLE_MARK) && !title.text.includes('\n') ? { text: title.text.slice(TITLE_MARK.length) } : null;
}

/** The content with the words of a text changed, where null are the default ones. */
export const withText = (content: TicketContent, id: string, changed: string | null): TicketContent =>
  replaceBlock(content, id, (block) => (block.type === 'text' ? { ...block, text: changed } : block));

export const withTitle = (content: TicketContent, title: string | null) => withText(content, PANEL_TEXT_ID.title, title && asTitle(title));

/** The content without an emoji on its buttons, as Discord refuses a message with a deleted one. A button of only that emoji goes with it. */
export function withoutButtonEmoji(content: TicketContent, isDeleted: (emoji: string) => boolean): TicketContent {
  const without = (button: MessageButton): MessageButton[] => {
    if (!button.emoji || !isDeleted(button.emoji)) return [button];
    return button.label ? [{ ...button, emoji: null }] : [];
  };
  return mapBlocks(content, (block): (WelcomeBlock | SlotBlock)[] => {
    if (block.type === 'buttons') return [{ ...block, buttons: block.buttons.flatMap(without) }];
    if (block.type !== 'text' || block.accessory?.type !== 'button') return [block];
    const [button] = without(block.accessory.button);
    return [{ ...block, accessory: button ? { type: 'button', button } : null }];
  });
}

/** Whether a button of the content has such an emoji. */
export const hasButtonEmoji = (content: TicketContent, isDeleted: (emoji: string) => boolean) =>
  welcomeButtonsOf(content).some(({ emoji }) => emoji !== null && isDeleted(emoji));
