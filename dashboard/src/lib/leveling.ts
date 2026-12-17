import type { LevelingAnswer, LevelingMessageKind, LevelingMessages, LevelingMessagesAnswer, LevelingSettings } from 'bot/api';

import {
  boxOf,
  cardBlock,
  dividerBlock,
  type EditorTexts,
  type Example,
  EXAMPLE_COLORS,
  messageProblem,
  picturesBlock,
  type Problem,
  slotExamples,
  textBlock,
  withLook,
  withPicture,
} from '@/lib/message';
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

/** Announcements to start from: the default one, the same without a box, a single line, and some that make more of it. */
export function levelingExamples(kind: LevelingMessageKind, { defaults, cards }: LevelingMessagesAnswer, t: EditorTexts): Example[] {
  // Raw, as the texts have the placeholders' braces
  const text = (key: 'Line' | 'Card' | 'CardFooter' | 'Quiet' | 'Evolving' | 'EvolvingText' | 'Podium' | 'PodiumFooter' | 'Shoutout' | 'Spotlight') =>
    t.raw(`exampleText.${kind}${key}` as 'exampleText.levelUpLine') as string;
  const example = (
    name: 'line' | 'card' | 'quiet' | 'evolving' | 'podium' | 'shoutout' | 'spotlight' | 'drawnLevelUp' | 'drawnWinner' | 'drawnRanking',
    parts: Example['content']['parts'],
  ): Example => ({
    name: t(`example.${name}.name`),
    description: t(`example.${name}.about`),
    content: { parts },
  });
  const own =
    kind === 'levelUp'
      ? [
          example('card', [
            boxOf('card-box', null, [
              withPicture('card-text', text('Card'), '{user.avatar}'),
              dividerBlock('card-divider'),
              textBlock('card-footer', text('CardFooter')),
            ]),
          ]),
          example('quiet', [textBlock('quiet', text('Quiet'))]),
          example('evolving', [
            boxOf('evolving-box', EXAMPLE_COLORS.purple, [
              textBlock('evolving-title', text('Evolving')),
              withPicture('evolving-text', text('EvolvingText'), '{user.avatar}'),
            ]),
          ]),
        ]
      : [
          example('podium', [
            boxOf('podium-box', null, [
              withPicture('podium-text', text('Podium'), '{winner.avatar}'),
              dividerBlock('podium-divider'),
              textBlock('podium-ranking', '{ranking}'),
              textBlock('podium-footer', text('PodiumFooter')),
            ]),
          ]),
          example('shoutout', [textBlock('shoutout', text('Shoutout'))]),
          example('spotlight', [
            boxOf('spotlight-box', EXAMPLE_COLORS.yellow, [
              picturesBlock('spotlight-picture', '{winner.avatar}'),
              textBlock('spotlight-text', text('Spotlight')),
            ]),
          ]),
        ];
  const looks = cards.presets[kind];
  const drawn =
    kind === 'levelUp'
      ? withLook(looks, 'midnight', (look) => example('drawnLevelUp', [textBlock('drawn-text', text('Line')), cardBlock('drawn-card', look)]))
      : [
          ...withLook(looks, 'frosted', (look) => example('drawnWinner', [textBlock('drawn-text', text('Line')), cardBlock('drawn-card', look)])),
          ...withLook(looks, 'midnight', (look) =>
            example('drawnRanking', [
              boxOf('drawn-ranking-box', EXAMPLE_COLORS.pink, [
                cardBlock('drawn-ranking-card', look),
                textBlock('drawn-ranking', '{ranking}'),
                textBlock('drawn-ranking-footer', text('PodiumFooter')),
              ]),
            ]),
          ),
        ];
  return [...slotExamples(defaults[kind].content, null, t), example('line', [textBlock('line', text('Line'))]), ...own, ...drawn];
}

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
