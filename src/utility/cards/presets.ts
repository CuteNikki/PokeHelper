import { isDeepStrictEqual } from 'node:util';

import { badgeLine, type Card, cardLine, type CardLine, type CardShadow, DEFAULT_SPACING, defaultCard } from 'utility/cards/card';

export const CARD_PRESET_IDS = [
  'frosted',
  'nightSky',
  'sunset',
  'neon',
  'minimal',
  'synthwave',
  'dreamy',
  'terminal',
  'sticker',
  'elegant',
  'headline',
  'mint',
] as const;
export type CardPresetId = (typeof CARD_PRESET_IDS)[number];

export interface CardPreset {
  id: CardPresetId;
  /** The two colors its button shows. */
  swatch: [string, string];
  card: Card;
}

/** The words of a card, in the server's language: what it's for, like WELCOME, and which member someone is, with {memberCount} in it. */
export interface CardWords {
  label: string;
  member: string;
}

const line = (text: string, size: number, color: string, extra: Partial<CardLine> = {}) => cardLine({ text, size, color, ...extra });

/** A hard shadow without blur, offset to the bottom right, for the sticker and retro looks. */
const hardShadow = (color: string, x = 4, y = 4, opacity = 100): CardShadow => ({ color, opacity, blur: 0, x, y });

/** Ready-made looks to start from. The first is the card new ones get; the others change what makes them different from it. */
export function cardPresets({ label, member }: CardWords): CardPreset[] {
  const base = defaultCard(label);
  const make = (over: {
    layout?: Card['layout'];
    background?: Partial<Card['background']>;
    decor?: Partial<Card['decor']>;
    spacing?: Partial<Card['spacing']>;
    panel?: Partial<Card['panel']>;
    avatar?: Partial<Card['avatar']>;
    lines: CardLine[];
  }): Card => ({
    layout: over.layout ?? 'row',
    background: { ...base.background, type: 'gradient', ...over.background },
    decor: { ...base.decor, ...over.decor },
    panel: { ...base.panel, ...over.panel },
    avatar: { ...base.avatar, ...over.avatar },
    spacing: { ...DEFAULT_SPACING, ...over.spacing },
    lines: over.lines,
  });

  return [
    { id: 'frosted', swatch: ['#f9a8d4', '#c4b5fd'], card: base },
    {
      id: 'nightSky',
      swatch: ['#020617', '#818cf8'],
      card: make({
        layout: 'stack',
        background: { color: '#020617', color2: '#1e1b4b', angle: 180 },
        decor: { type: 'sparkles', color: '#e0e7ff', opacity: 80, size: 150 },
        spacing: { padding: 32, avatarGap: 18, lineGap: 6, inset: 24 },
        panel: {
          enabled: true,
          color: '#ffffff',
          opacity: 5,
          radius: 24,
          blur: 4,
          border: true,
          borderColor: '#ffffff',
          borderOpacity: 4,
          borderWidth: 4,
          borderStyle: 'dotted',
          shadow: false,
        },
        avatar: { enabled: false, size: 120, radius: 100, ringColor: '#818cf8', shadowStyle: { color: '#818cf8', opacity: 60, blur: 40, x: 0, y: 0 } },
        lines: [
          line(label, 20, '#a5b4fc', { font: 'space-grotesk', weight: 500, uppercase: true, spacing: 10 }),
          line('{user.name}', 52, '#ffffff', { font: 'space-grotesk', weight: 700 }),
          line('{server.name}', 24, '#94a3b8', { font: 'space-grotesk', weight: 400 }),
        ],
      }),
    },
    {
      id: 'sunset',
      swatch: ['#fb923c', '#ec4899'],
      card: make({
        layout: 'stack',
        background: { color: '#fb923c', color2: '#db2777', angle: 160 },
        decor: { type: 'dots', color: '#ffffff', opacity: 28 },
        spacing: { padding: 32, avatarGap: 20, lineGap: 8 },
        panel: { color: '#ffffff', opacity: 16, radius: 56, blur: 16, shadow: false },
        avatar: { size: 130, radius: 100 },
        lines: [
          line('{user.name}', 50, '#ffffff', { font: 'playfair-display', weight: 700, shadow: true }),
          line('{server.name}', 26, '#ffffff', { font: 'poppins', weight: 500, opacity: 85, shadow: true }),
        ],
      }),
    },
    {
      id: 'neon',
      swatch: ['#020617', '#22d3ee'],
      card: make({
        layout: 'stack',
        background: { type: 'image', image: 'userBanner', color: '#020617', color2: '#164e63', angle: 135, dim: 50, fallback: 'gradient' },
        decor: { type: 'stripes', color: '#ffffff', opacity: 8, angle: 45 },
        spacing: { padding: 40, lineGap: 4 },
        panel: { color: '#000000', opacity: 40, radius: 28, blur: 10, borderColor: '#22d3ee', borderOpacity: 80 },
        avatar: { enabled: false },
        lines: [
          line(label, 30, '#22d3ee', { font: 'oswald', weight: 500, uppercase: true, spacing: 14, lineHeight: 120 }),
          line('{user.name}', 90, '#ffffff', {
            font: 'oswald',
            weight: 700,
            uppercase: true,
            spacing: 2,
            lineHeight: 115,
            shadow: true,
            shadowStyle: { color: '#22d3ee', opacity: 70, blur: 22, x: 0, y: 0 },
          }),
          line(member, 28, '#67e8f9', { font: 'oswald', weight: 400, spacing: 4, opacity: 85 }),
        ],
      }),
    },
    {
      id: 'minimal',
      swatch: ['#f8fafc', '#cbd5e1'],
      card: make({
        background: { color: '#f8fafc', color2: '#e2e8f0', angle: 135 },
        decor: { type: 'none' },
        spacing: { padding: 56, avatarGap: 56, lineGap: 4 },
        panel: { enabled: false, blur: 0, border: false, shadow: false },
        avatar: { size: 220, radius: 44, ring: false },
        lines: [
          line(member, 22, '#0f172a', { weight: 600, uppercase: true, spacing: 4, opacity: 50 }),
          line('{user.name}', 66, '#0f172a', { weight: 800, spacing: -2, lineHeight: 115 }),
          line('@{user.username}', 30, '#0f172a', { opacity: 60 }),
        ],
      }),
    },
    {
      id: 'synthwave',
      swatch: ['#1e1b4b', '#f0abfc'],
      card: make({
        background: { color: '#1e1b4b', color2: '#831843', angle: 180 },
        decor: { type: 'grid', color: '#f0abfc', opacity: 30, spacing: 90, size: 80 },
        panel: {
          color: '#0b0620',
          opacity: 60,
          radius: 12,
          blur: 6,
          borderColor: '#f0abfc',
          borderOpacity: 90,
          borderWidth: 3,
          shadow: true,
          shadowStyle: { color: '#f0abfc', opacity: 35, blur: 40, x: 0, y: 0 },
        },
        avatar: { radius: 0, ringColor: '#f0abfc', shadowStyle: hardShadow('#f0abfc', 8, 8, 60) },
        lines: [
          badgeLine(label, 22, '#f0abfc', { font: 'jetbrains-mono', weight: 700, uppercase: true, spacing: 3, color: '#0b0620', badgeRadius: 0 }),
          line('{user.name}', 70, '#ffffff', { font: 'bebas-neue', spacing: 3, shadow: true, shadowStyle: hardShadow('#f0abfc') }),
          line('@{user.username}', 26, '#f5d0fe', { font: 'jetbrains-mono', weight: 400, opacity: 90 }),
        ],
      }),
    },
    {
      id: 'dreamy',
      swatch: ['#0ea5e9', '#a78bfa'],
      card: make({
        layout: 'row-reverse',
        background: { color: '#0ea5e9', color2: '#a78bfa', angle: 120 },
        decor: { type: 'bokeh', color: '#ffffff', opacity: 38, size: 120, blur: 3 },
        panel: { color: '#ffffff', opacity: 20, radius: 80, blur: 18, borderOpacity: 60, borderWidth: 2, shadow: false },
        spacing: { padding: 56 },
        avatar: { size: 190, radius: 100 },
        lines: [
          badgeLine(label, 22, '#ffffff', { font: 'nunito', weight: 800, uppercase: true, spacing: 3, color: '#0369a1', badgeOpacity: 90 }),
          line('{user.name}', 56, '#ffffff', { font: 'nunito', weight: 800, shadow: true }),
          line('@{user.username}', 28, '#ffffff', { font: 'nunito', weight: 600, opacity: 85, shadow: true }),
        ],
      }),
    },
    {
      id: 'terminal',
      swatch: ['#0b0f14', '#22c55e'],
      card: make({
        background: { type: 'color', color: '#0b0f14' },
        decor: { type: 'grid', color: '#22c55e', opacity: 10, spacing: 60, size: 60 },
        panel: {
          color: '#0d1117',
          opacity: 88,
          radius: 10,
          blur: 0,
          borderColor: '#22c55e',
          borderOpacity: 80,
          borderWidth: 2,
          borderStyle: 'dashed',
          shadow: false,
        },
        avatar: { size: 170, radius: 12, ringColor: '#22c55e', shadow: false },
        lines: [
          line(`> ${label.toLowerCase()}`, 24, '#22c55e', { font: 'jetbrains-mono', weight: 500 }),
          line('{user.name}', 46, '#4ade80', { font: 'jetbrains-mono', weight: 700 }),
          line('@{user.username}', 26, '#9ca3af', { font: 'jetbrains-mono', weight: 400 }),
        ],
      }),
    },
    {
      id: 'sticker',
      swatch: ['#fde047', '#ec4899'],
      card: make({
        background: { type: 'color', color: '#fde047' },
        decor: { type: 'dots', color: '#111827', opacity: 18, size: 140, spacing: 110 },
        panel: {
          color: '#ffffff',
          opacity: 100,
          radius: 28,
          blur: 0,
          borderColor: '#111827',
          borderOpacity: 100,
          borderWidth: 6,
          shadow: true,
          shadowStyle: hardShadow('#111827', 10, 10),
        },
        avatar: { radius: 44, ringColor: '#111827', shadowStyle: hardShadow('#ec4899', 8, 8) },
        lines: [
          badgeLine(label, 24, '#ec4899', {
            font: 'poppins',
            weight: 800,
            uppercase: true,
            spacing: 2,
            color: '#ffffff',
            badgeRadius: 40,
            shadow: true,
            shadowStyle: hardShadow('#111827', 3, 3),
          }),
          line('{user.name}', 54, '#111827', { font: 'poppins', weight: 800 }),
          line('@{user.username}', 28, '#111827', { font: 'poppins', weight: 600, opacity: 70 }),
        ],
      }),
    },
    {
      id: 'elegant',
      swatch: ['#1c1917', '#d4af37'],
      card: make({
        layout: 'stack',
        background: { color: '#1c1917', color2: '#44403c', angle: 160 },
        decor: { type: 'none' },
        spacing: { padding: 32, avatarGap: 16, lineGap: 6 },
        panel: { color: '#000000', opacity: 30, radius: 20, blur: 0, borderColor: '#d4af37', borderOpacity: 70, borderWidth: 1, shadow: false },
        avatar: { size: 110, radius: 100, ringColor: '#d4af37', shadow: false },
        lines: [
          line(label, 18, '#d4af37', { font: 'lora', weight: 600, uppercase: true, spacing: 8, lineHeight: 130 }),
          line('{user.name}', 46, '#faf5e6', { font: 'playfair-display', weight: 700 }),
          line('@{user.username}', 24, '#d6c7a1', { font: 'lora', weight: 400, italic: true }),
        ],
      }),
    },
    {
      id: 'headline',
      swatch: ['#0f172a', '#5eead4'],
      card: make({
        layout: 'stack-reverse',
        background: { color: '#0f172a', color2: '#134e4a', angle: 160 },
        decor: { type: 'waves', color: '#5eead4', opacity: 22, size: 120 },
        spacing: { padding: 28, avatarGap: 16, lineGap: 4 },
        panel: { enabled: false, blur: 0, border: false, shadow: false },
        avatar: { size: 124, radius: 100, ringColor: '#5eead4', shadow: false },
        lines: [
          line(label, 22, '#5eead4', { font: 'montserrat', weight: 400, uppercase: true, spacing: 12 }),
          line('{user.name}', 52, '#ffffff', { font: 'montserrat', weight: 800, spacing: -1, lineHeight: 120 }),
          line('@{user.username}', 22, '#99f6e4', { font: 'montserrat', weight: 500, opacity: 80 }),
        ],
      }),
    },
    {
      id: 'mint',
      swatch: ['#a7f3d0', '#67e8f9'],
      card: make({
        background: { color: '#a7f3d0', color2: '#67e8f9', angle: 90 },
        decor: { type: 'dots', color: '#ffffff', opacity: 45, size: 160, spacing: 130 },
        spacing: { padding: 40, avatarGap: 36, lineGap: 8 },
        panel: { color: '#ffffff', opacity: 85, radius: 80, blur: 0, border: false, shadowStyle: { color: '#0f766e', opacity: 25, blur: 30, x: 0, y: 12 } },
        avatar: { size: 170, radius: 100, ringColor: '#0f766e', shadowStyle: { color: '#0f766e', opacity: 30, blur: 20, x: 0, y: 8 } },
        lines: [
          line('{user.name}', 46, '#134e4a', { font: 'nunito', weight: 800 }),
          line('@{user.username}', 26, '#0f766e', { font: 'nunito', weight: 600 }),
          badgeLine(label, 18, '#0f766e', { font: 'nunito', weight: 800, uppercase: true, spacing: 3, color: '#ffffff' }),
        ],
      }),
    },
  ];
}

/**
 * A card's look without what its lines say, which stays the same in every language. As plain JSON, like a saved card, which has no
 * fields that are undefined.
 */
const lookOf = (card: Card): unknown => JSON.parse(JSON.stringify({ ...card, lines: card.lines.map((line) => ({ ...line, text: '' })) }));

/** The preset a card was made from, if only its words were changed since, or null for a card of its own. */
export function presetOf(card: Card): CardPresetId | null {
  const look = lookOf(card);
  // Compared whatever order the fields are in, as the database keeps them in its own
  return cardPresets({ label: '', member: '' }).find((preset) => isDeepStrictEqual(lookOf(preset.card), look))?.id ?? null;
}
