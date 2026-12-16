import type { SlotName, TicketContent, TicketPanelSettings, TicketTypeAnswer, TicketTypeProblem, TicketTypeSettings } from 'bot/api';
import type { Messages, useTranslations } from 'next-intl';

import { blocksOf, boxesOf } from '@/lib/discord/parts';
import { type Example, partsProblem, type Problem, textsOf } from '@/lib/message';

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
export function mentionsStaff(content: TicketContent, staffNames: string[]) {
  const texts = textsOf(content).map((text) => text.toLowerCase());
  return ['{ticket.staff}', ...staffNames.map((name) => `@${name.toLowerCase()}`)].some((mention) => texts.some((text) => text.includes(mention)));
}

/** Messages to start from: the default one, and the same with the bot's own part under the box, or without a box. */
export function ticketExamples(content: TicketContent, slot: SlotName, t: ReturnType<typeof useTranslations<'ticketsPage'>>): Example[] {
  const example = (name: 'default' | 'below' | 'plain', made: TicketContent): Example => ({
    name: t(`examples.${name}.name`),
    description: t(`examples.${name}.about`),
    content: made,
  });
  const [box] = boxesOf(content);
  const isOwn = (block: (typeof box.blocks)[number]) => block.type === 'slot' && block.slot === slot;
  return [
    example('default', content),
    example('below', { parts: [{ ...box, blocks: box.blocks.filter((block) => !isOwn(block)) }, ...box.blocks.filter(isOwn)] }),
    example('plain', { parts: blocksOf(content) }),
  ];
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
