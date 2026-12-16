import type { TicketPanelAnswer, TicketPanelSettings, TicketTypeAnswer, TicketTypeProblem, TicketTypeSettings } from 'bot/api';

/** Why a panel can't be saved yet, by its text in ticketsPage.problems, or null if it can. The bot checks it again. */
export function ticketPanelProblem({ name, description }: TicketPanelSettings, limits: TicketPanelAnswer['limits']) {
  if (!name.trim()) return 'name';
  return description !== null && description.length > limits.description ? 'description' : null;
}

/** Why a type can't be saved yet, like a panel. */
export function ticketTypeProblem({ name, openingText, questions }: TicketTypeSettings, limits: TicketTypeAnswer['limits']) {
  if (!name.trim()) return 'name';
  if (openingText !== null && openingText.length > limits.openingText) return 'openingText';
  return questions.some((question) => !question.trim()) ? 'question' : null;
}

/** What keeps tickets from opening with these settings, saved or not. */
export function openingProblem({ mode, categoryId }: TicketTypeSettings, { problems, blockedCategories }: TicketTypeAnswer): TicketTypeProblem | null {
  if (mode === 'thread') return problems.thread;
  if (categoryId === null) return problems.panelCategory;
  return blockedCategories.includes(categoryId) ? 'permissions' : null;
}

/** The text of the posted panel, built like the bot does it. */
export const ticketPanelText = ({ title, description }: TicketPanelSettings, defaults: TicketPanelAnswer['defaults'], isOn: boolean) =>
  [`### ${title?.trim() || defaults.title}`, description?.trim() || defaults.description, ...(isOn ? [] : ['', `-# ${defaults.disabled}`])].join('\n');

/** A ticket's name from its type's format, like the bot makes it, and as Discord writes it: channels have neither capitals nor spaces. */
export function ticketName(format: string, values: Record<'number' | 'type' | 'user', string>, mode: TicketTypeSettings['mode']) {
  const filled = format.replace(/\{(number|type|user)\}/gi, (_match, key: string) => values[key.toLowerCase() as keyof typeof values]).trim() || values.number;
  return mode === 'thread' ? filled : filled.toLowerCase().replaceAll(/\s+/g, '-');
}
