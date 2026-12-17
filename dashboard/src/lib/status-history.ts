import type { StatusStretch } from 'bot/api';

/** How a day went, which its bar on the status page shows. */
export type DayLevel = 'up' | 'short' | 'long' | 'none';

/** At least this much of a day online counts as online: a restart now and then is a minute or two. */
const UP = 0.995;
/** At least this much is a short outage, and less a long one. */
const SHORT = 0.95;

/** How much of the stretches the bot was online, from 0 to 1, or null when there's nothing known about them. */
export function uptimeOf(stretches: StatusStretch[]): number | null {
  const tracked = stretches.reduce((sum, stretch) => sum + stretch.tracked, 0);
  return tracked === 0 ? null : stretches.reduce((sum, stretch) => sum + stretch.online, 0) / tracked;
}

export function levelOf(stretch: StatusStretch): DayLevel {
  const uptime = uptimeOf([stretch]);
  if (uptime === null) return 'none';
  return uptime >= UP ? 'up' : uptime >= SHORT ? 'short' : 'long';
}

/**
 * Rounded down to two decimals of a percent, so a day with a minute offline never shows as 100%. Rounded up instead when it's that close
 * to 0, so a day with a minute online never shows as 0%.
 */
export const roundUptime = (uptime: number) => (uptime < 1e-4 && uptime > 0 ? 1e-4 : Math.floor(uptime * 1e4) / 1e4);

/** The average ping over the stretches, weighed by how long it was online in each, and the highest one. Null when it was never online. */
export function pingOf(stretches: StatusStretch[]): { average: number; highest: number } | null {
  const measured = stretches.filter((stretch): stretch is StatusStretch & { ping: number } => stretch.ping !== null && stretch.online > 0);
  if (measured.length === 0) return null;
  const minutes = measured.reduce((sum, stretch) => sum + stretch.online, 0);
  return {
    average: Math.round(measured.reduce((sum, stretch) => sum + stretch.ping * stretch.online, 0) / minutes),
    highest: Math.max(...measured.map((stretch) => stretch.ping)),
  };
}
