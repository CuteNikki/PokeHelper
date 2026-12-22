// Made by `bun run site-code` in the bot's folder from src/utility/leveling/xp.ts. Don't change it here.
/** The level a total of XP reaches. */
export const getLevelFromXP = (xp: number) => Math.floor(0.1 * Math.sqrt(xp));
/** The total of XP a level takes. */
export const getXPForLevel = (level: number) => Math.pow(level / 0.1, 2);

/** How far someone with a total of XP is on the way from their level to the next, from 0 to 1. */
export function levelProgress(xp: number): number {
  const level = getLevelFromXP(xp);
  const start = getXPForLevel(level);
  return Math.min(1, Math.max(0, (xp - start) / (getXPForLevel(level + 1) - start)));
}
