import type { LevelingAnswer, LevelingSettings } from 'bot/api';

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
