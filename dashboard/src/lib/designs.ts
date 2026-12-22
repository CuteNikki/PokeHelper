/**
 * The designs of the website to choose from. The one that's picked is kept in a cookie and is on <html> as `data-design`, which sets its
 * colors, shapes and fonts (app/designs.css). Once one is chosen for good, the others and everything in here can go.
 */
export const DESIGNS = ['current', 'polished', 'horizon', 'colorful', 'playground', 'planner', 'dex'] as const;
export type Design = (typeof DESIGNS)[number];
/** The ones to choose from now. The others were turned down, and are only still there under their links. */
export const OFFERED: Design[] = ['current', 'polished', 'horizon', 'colorful'];
export const DEFAULT_DESIGN: Design = 'current';

export const DESIGN_COOKIE = 'design';

export const isDesign = (value: unknown): value is Design => DESIGNS.includes(value as Design);
