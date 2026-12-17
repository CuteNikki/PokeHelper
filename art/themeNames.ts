/**
 * The names of the themes, apart from their drawings, so the website can tell which one is worn without loading the canvas: its scene
 * changes with the bot's profile. Each one has a folder in `art/out` and a drawing in `art/themes`.
 */
export const THEME_NAMES = [
  'standard',
  'spring',
  'summer',
  'autumn',
  'winter',
  'halloween',
  'christmas',
  'newYear',
  'valentines',
  'easter',
  'pride',
  'birthday',
] as const;

export type ThemeName = (typeof THEME_NAMES)[number];
