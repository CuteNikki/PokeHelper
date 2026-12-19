import type { InsightsAnswer, UsageTotals } from 'bot/api';

const HOUR = 60 * 60 * 1000;

/** What the bot counts direct messages as, in place of a server's ID. */
export const DIRECT_MESSAGES = '@me';

/** How long each stretch of a range is. */
export const STRETCH_LENGTHS: Record<InsightsAnswer['stretch'], number> = { hour: HOUR, day: 24 * HOUR };

/** The counts in the order the page shows them. */
export const METRICS: (keyof UsageTotals)[] = ['commands', 'components', 'messages', 'joins', 'leaves'];

/** The least top a chart has, so a quiet range isn't drawn as if it was busy. */
const LEAST_TOP = 4;

/** A round top for a chart, like 5, 20 or 500, at least as high as the highest count, and even so its middle is round too. */
export function niceTop(highest: number) {
  const target = Math.max(LEAST_TOP, highest);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = [1, 2, 4, 5, 10].find((factor) => factor * magnitude >= target) ?? 10;
  return step * magnitude;
}

/** When the range before this one starts, which can be compared with only when counting had begun by then. */
export function previousStart({ stretches, stretch }: Pick<InsightsAnswer, 'stretches' | 'stretch'>) {
  return stretches[0].start - stretches.length * STRETCH_LENGTHS[stretch];
}

/** How much a count changed from the range before, as a share like 0.25 for a quarter more, or null when there's nothing to compare with. */
export function changeOf(answer: Pick<InsightsAnswer, 'stretches' | 'stretch' | 'since' | 'totals' | 'previous'>, metric: keyof UsageTotals) {
  if (answer.since === null || answer.since > previousStart(answer)) return null;
  const before = answer.previous[metric];
  return before === 0 ? null : (answer.totals[metric] - before) / before;
}
