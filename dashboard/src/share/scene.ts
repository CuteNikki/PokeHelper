import type { ThemeName } from 'bot/api';

/**
 * The site's light theme for the pictures shared links show, which are drawn without its stylesheet. The same as in globals.css, which
 * scene.test.ts checks.
 */
export const COLORS = {
  background: 'oklch(1 0 0)',
  foreground: 'oklch(0.145 0.025 272)',
  primary: 'oklch(0.47 0.19 270)',
  'primary-foreground': 'oklch(0.985 0.006 272)',
  destructive: 'oklch(0.53 0.22 27)',
  border: 'oklch(0.922 0.006 272)',
};

export interface Scene {
  dawn: string;
  'ridge-far': string;
  'ridge-near': string;
  cloud: string;
}

/** The everyday landscape, and what each season changes about it. */
export const EVERYDAY: Scene = { dawn: '#cfdfff', 'ridge-far': '#c9dafd', 'ridge-near': '#e2ebfe', cloud: '#ffffff' };
export const SEASONS: Partial<Record<ThemeName, Partial<Scene>>> = {
  spring: { dawn: '#d6e7ff', 'ridge-far': '#c6e8d0', 'ridge-near': '#e5f5ea' },
  easter: { dawn: '#d3ecff', 'ridge-far': '#cbebcd', 'ridge-near': '#e7f6e5' },
  summer: { dawn: '#bfe2ff', 'ridge-far': '#bfe6c2', 'ridge-near': '#e2f5df' },
  autumn: { dawn: '#ffdfbd', 'ridge-far': '#f3c99e', 'ridge-near': '#fbe7d3', cloud: '#fff7ee' },
  winter: { dawn: '#d0e0f5', 'ridge-far': '#e3ebf7', 'ridge-near': '#f4f7fc' },
  halloween: { dawn: '#e3d1f7', 'ridge-far': '#cbb2e7', 'ridge-near': '#ece1f7', cloud: '#f7f0ff' },
  christmas: { dawn: '#cad9f8', 'ridge-far': '#e2eafb', 'ridge-near': '#f5f8fe' },
  newYear: { dawn: '#dad8f8', 'ridge-far': '#cfcff3', 'ridge-near': '#e9e9fb' },
  valentines: { dawn: '#ffd6e4', 'ridge-far': '#ffc6d8', 'ridge-near': '#ffe7ef' },
};

export const sceneOf = (season: ThemeName): Scene => ({ ...EVERYDAY, ...SEASONS[season] });
