import type { LevelingAnswer, LevelingMessageKind, LevelingMessages, LevelingMessagesAnswer, LevelingSettings } from 'bot/api';

import { type EditorTexts, type Example, messageProblem, type Problem, slotExamples, textBlock } from '@/lib/message';
import { fillPlaceholders } from '@/lib/placeholders';

type Limits = LevelingAnswer['limits'];

export const isLevel = (level: number, limits: Limits) => Number.isInteger(level) && level >= 1 && level <= limits.level;
export const isMultiplier = (multiplier: number, limits: Limits) => multiplier > 0 && multiplier <= limits.multiplier;

/** Why the settings can't be saved yet, by its text in levelingPage.problems, or null if they can. The bot checks them again. */
export function levelingProblem(settings: LevelingSettings, limits: Limits): 'level' | 'multiplier' | null {
  if (settings.rewards.some(({ level }) => !isLevel(level, limits))) return 'level';
  if ([...settings.channelMultipliers, ...settings.roleMultipliers].some(({ multiplier }) => !isMultiplier(multiplier, limits))) return 'multiplier';
  return null;
}

/** How far apart the levels of new rewards are. */
const REWARD_STEP = 5;
/** The level a new reward starts with: a bit above the highest one so far. */
export const nextRewardLevel = ({ rewards }: LevelingSettings, limits: Limits) =>
  Math.min(limits.level, Math.max(0, ...rewards.map(({ level }) => level).filter((level) => isLevel(level, limits))) + REWARD_STEP);

/** The announcements, in the order of their tabs. */
export const LEVELING_MESSAGE_KINDS = ['levelUp', 'weekly', 'monthly'] as const satisfies readonly LevelingMessageKind[];

/** Which announcement can't be saved yet and why, or null if all can. */
export function levelingMessagesProblem(messages: LevelingMessages): { kind: LevelingMessageKind; problem: Problem } | null {
  for (const kind of LEVELING_MESSAGE_KINDS) {
    const problem = messageProblem(messages[kind].content);
    if (problem) return { kind, problem };
  }
  return null;
}

/** Announcements to start from: the default one, the same without a box, and one that's a single line. */
export const levelingExamples = (kind: LevelingMessageKind, defaults: LevelingMessagesAnswer['defaults'], t: EditorTexts): Example[] => [
  ...slotExamples(defaults[kind].content, null, t),
  {
    name: t('example.line.name'),
    description: t('example.line.about'),
    // Raw, as the text has the placeholders' braces
    content: { parts: [textBlock('line', t.raw(`exampleText.${kind}Line`) as string)] },
  },
];

/** The placeholder that puts the line in the text, which is written below the message: about the roles of a level, or each line of the ranking. */
export const LINE_PLACEHOLDER: Record<LevelingMessageKind, string> = { levelUp: 'level.rewards', weekly: 'ranking', monthly: 'ranking' };

/**
 * What the placeholders of a message and of each of its lines are filled with, with the line as it's on the page, saved or not. A line has the
 * general ones too, which are the same as the message's, besides the ones about a person.
 */
export function levelingPlaceholders({ line, places }: { line: string; places: number }, kind: LevelingMessageKind, answer: LevelingMessagesAnswer) {
  const ofMessage = answer.placeholders[kind];
  const general = Object.fromEntries(Object.entries(ofMessage).filter(([name]) => /^(server|memberCount|now)(\.|$)/.test(name)));
  const ofLines = answer.lines[kind].map((own) => ({ ...own, ...general }));
  const filled = ofLines
    .slice(0, places)
    .map((placeholders) => fillPlaceholders(line, { placeholders }).trim())
    .join('\n');
  return { message: { ...ofMessage, [LINE_PLACEHOLDER[kind]]: { '': filled } }, line: ofLines[0] ?? general };
}
