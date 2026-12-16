import type { SlotContent, TicketPanelSettings, TicketTypeAnswer, TicketTypeProblem, TicketTypeSettings } from 'bot/api';
import type { Messages } from 'next-intl';

import {
  boxOf,
  dividerBlock,
  type EditorTexts,
  type Example,
  EXAMPLE_COLORS,
  type MessageContent,
  partsProblem,
  type Problem,
  slotBlock,
  slotExamples,
  textBlock,
  textsOf,
  withPicture,
} from '@/lib/message';

/** Why a panel or type can't be saved yet: something of its message, or one of these, by its text in ticketsPage.problems. */
export type TicketProblem = { part: Problem; maxText?: number } | { message: keyof Messages['ticketsPage']['problems'] };

/** Why a panel can't be saved yet, or null if it can. The bot checks it again. */
export function ticketPanelProblem({ name, message }: TicketPanelSettings): TicketProblem | null {
  if (!name.trim()) return { message: 'name' };
  const part = partsProblem(message, false);
  return part && { part };
}

/** How long the texts of a ticket's first message can be, so the answers to its questions still fit. */
export const ticketTextLength = ({ questions }: TicketTypeSettings, { text, answer }: TicketTypeAnswer['limits']) => text - questions.length * answer;

/** Why a type can't be saved yet, like a panel. */
export function ticketTypeProblem(settings: TicketTypeSettings, limits: TicketTypeAnswer['limits']): TicketProblem | null {
  if (!settings.name.trim()) return { message: 'name' };
  if (settings.questions.some((question) => !question.trim())) return { message: 'question' };
  const maxText = ticketTextLength(settings, limits);
  const part = partsProblem(settings.message, true, maxText);
  return part && { part, maxText };
}

/** Whether a text pings the staff if the type does, which only roles that are mentioned get. */
export function mentionsStaff(content: SlotContent, staffNames: string[]) {
  const texts = textsOf(content).map((text) => text.toLowerCase());
  return ['{ticket.staff}', ...staffNames.map((name) => `@${name.toLowerCase()}`)].some((mention) => texts.some((text) => text.includes(mention)));
}

/** A name as it's put in a text, where nothing in it is read as formatting, like the bot does it. */
export const escapeName = (name: string) => name.replaceAll(/[\\*_~`|]/g, '\\$&');

/** What keeps tickets from opening with these settings, saved or not. */
export function openingProblem({ mode, categoryId }: TicketTypeSettings, { problems, blockedCategories }: TicketTypeAnswer): TicketTypeProblem | null {
  if (mode === 'thread') return problems.thread;
  if (categoryId === null) return problems.panelCategory;
  return blockedCategories.includes(categoryId) ? 'permissions' : null;
}

/** A ticket's name from its type's format, like the bot makes it, and as Discord writes it: channels have neither capitals nor spaces. */
export function ticketName(format: string, values: Record<'number' | 'type' | 'user', string>, mode: TicketTypeSettings['mode']) {
  const filled = format.replace(/\{(number|type|user)\}/gi, (_match, key: string) => values[key.toLowerCase() as keyof typeof values]).trim() || values.number;
  return mode === 'thread' ? filled : filled.toLowerCase().replaceAll(/\s+/g, '-');
}

/** Panels to start from: the bot's own, and ones for help, reports and applications, each with the types to open a ticket with. */
export function ticketPanelExamples(content: MessageContent, t: EditorTexts): Example[] {
  const example = (name: keyof Messages['editor']['panelExample'], parts: MessageContent['parts']): Example => ({
    name: t(`panelExample.${name}.name`),
    description: t(`panelExample.${name}.about`),
    content: { parts },
  });
  const text = (key: keyof Messages['editor']['panelExampleText']) => t(`panelExampleText.${key}`);
  return [
    ...slotExamples(content, 'ticketTypes', t),
    example('short', [textBlock('short-text', text('short')), slotBlock('ticketTypes')]),
    example('helpDesk', [
      boxOf('help-box', EXAMPLE_COLORS.blurple, [
        textBlock('help-title', text('helpDesk')),
        dividerBlock('help-divider'),
        textBlock('help-footer', text('helpDeskFooter')),
      ]),
      slotBlock('ticketTypes'),
    ]),
    example('reports', [
      boxOf('reports-box', EXAMPLE_COLORS.red, [
        textBlock('reports-title', text('reports')),
        textBlock('reports-list', text('reportsList')),
        slotBlock('ticketTypes'),
      ]),
    ]),
    example('apply', [
      boxOf('apply-box', EXAMPLE_COLORS.green, [
        textBlock('apply-title', text('apply')),
        dividerBlock('apply-divider', false),
        textBlock('apply-list', text('applyList')),
        slotBlock('ticketTypes'),
      ]),
    ]),
  ];
}

/** First messages to start from: the bot's own, and ones from short to a checklist, each with the answers and buttons. */
export function ticketExamples(content: MessageContent, t: EditorTexts): Example[] {
  const example = (name: keyof Messages['editor']['ticketExample'], parts: MessageContent['parts']): Example => ({
    name: t(`ticketExample.${name}.name`),
    description: t(`ticketExample.${name}.about`),
    content: { parts },
  });
  // Raw, as the texts have the placeholders' braces
  const text = (key: keyof Messages['editor']['ticketExampleText']) => t.raw(`ticketExampleText.${key}`) as string;
  // Staff only get pinged by a text that mentions them
  const mentions = (id: string) => textBlock(id, '{user} {ticket.staff}');
  return [
    ...slotExamples(content, 'ticketButtons', t),
    example('short', [mentions('short-mentions'), textBlock('short-text', text('short')), slotBlock('ticketAnswers'), slotBlock('ticketButtons')]),
    example('card', [
      mentions('card-mentions'),
      boxOf('card-box', EXAMPLE_COLORS.blurple, [
        withPicture('card-text', text('card'), '{user.avatar}'),
        dividerBlock('card-divider'),
        slotBlock('ticketAnswers'),
        dividerBlock('card-footer-divider'),
        textBlock('card-footer', text('cardFooter')),
      ]),
      slotBlock('ticketButtons'),
    ]),
    example('checklist', [
      boxOf('checklist-box', EXAMPLE_COLORS.green, [
        mentions('checklist-mentions'),
        textBlock('checklist-text', text('checklist')),
        dividerBlock('checklist-divider'),
        slotBlock('ticketAnswers'),
        slotBlock('ticketButtons'),
      ]),
    ]),
  ];
}
