import { isDeepStrictEqual } from 'node:util';

import { badgeLine, type Card, cardLine, type CardLine, type CardShadow, completeCard, DEFAULT_SPACING, defaultCard, nearestWeight } from 'utility/cards/card';

export const CARD_PRESET_IDS = ['frosted', 'minimal', 'midnight', 'pastel', 'banner', 'nightSky', 'sunset', 'elegant'] as const;
export type CardPresetId = (typeof CARD_PRESET_IDS)[number];

export interface CardPreset {
  id: CardPresetId;
  /** The two colors its button shows. */
  swatch: [string, string];
  card: Card;
}

/**
 * The words of a card, in the server's language: what it's for, like WELCOME, and which member someone is, with {memberCount} in it. A kind
 * of message can also start with more, like the way to the next level for a level up.
 */
export interface CardWords {
  label: string;
  member: string;
  /** For a message that's about the server rather than a member, like a custom message: what's said in place of their name and username. */
  server?: { name: string; handle: string };
  /** Under the bar that shows the way to the next level. */
  progress?: string;
  bigNumber?: { value: string; label: string };
  chips?: string[];
}

/** How see-through the track of a bar and the fill of a chip are, behind text of the same color. */
const QUIET_FILL = 18;
/** How bold the small texts are. */
const SMALL_WEIGHT = 600;
const BIG_WEIGHT = 800;

/** How big a big number under the lines is, in parts of the name's size, and the name's size for a look without one. */
const STACKED_NUMBER = 0.85;
const DEFAULT_NAME_SIZE = 64;

/** How much a bar's color has to stand out from what's behind it, as a contrast ratio. */
const BAR_CONTRAST = 2;

const luminance = (hex: string) => {
  const channel = (index: number) => {
    const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
    return value <= 0.039_28 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};

/**
 * A bar's color: the look's accent, which is its first line's, or that line's badge, unless that fades into what's behind the bar, like a
 * white badge on a white panel, where the name's color stands in.
 */
function barColor(card: Card, swatch: [string, string], ink: string): string {
  const behind = card.panel.enabled && card.panel.opacity > HALF ? card.panel.color : swatch[0];
  const label = card.lines[0];
  const accent = label?.badge ? label.badgeColor : label?.color;
  return accent && contrast(accent, behind) >= BAR_CONTRAST ? accent : ink;
}
/** How see-through a panel can be at most for the bar to be on it rather than on the background. */
const HALF = 50;

/** The line that has the name, whose font and color the other parts take, so they look like they belong. */
const nameLine = (card: Card) => card.lines.find((each) => each.text === '{user.name}') ?? card.lines[0];

/** A look with the words and parts of a kind of message. */
function dress(card: Card, swatch: [string, string], words: CardWords): Card {
  const dressed = structuredClone(card);
  const name = nameLine(dressed);
  const ink = name?.color ?? '#1f1b2e';
  // The quieter color of the last line, like the username's, for what's said under a bar or a number
  const muted = dressed.lines.at(-1)?.color ?? ink;
  const font = name?.font ?? 'poppins';
  const style = (weight: number) => ({ font, weight: nearestWeight(font, weight) });

  if (words.server) {
    const { name: serverName, handle } = words.server;
    for (const each of dressed.lines) {
      if (each.text === '{user.name}') each.text = serverName;
      else if (each.text === '@{user.username}') each.text = handle;
    }
    dressed.avatar.image = 'serverIcon';
    const pictures: Partial<Record<Card['background']['image'], Card['background']['image']>> = { userBanner: 'serverBanner', userAvatar: 'serverIcon' };
    dressed.background.image = pictures[dressed.background.image] ?? dressed.background.image;
  }
  if (words.progress !== undefined) {
    dressed.progress = {
      ...dressed.progress,
      enabled: true,
      source: 'level',
      label: words.progress,
      ...(() => {
        const color = barColor(dressed, swatch, ink);
        return { color, color2: color };
      })(),
      trackColor: ink,
      trackOpacity: QUIET_FILL,
      labelColor: muted,
      ...style(SMALL_WEIGHT),
    };
  }
  if (words.bigNumber) {
    const isStacked = dressed.layout === 'stack' || dressed.layout === 'stack-reverse';
    // A stacked card has the number under the lines, where it only fits with the first line and the name
    if (isStacked) dressed.lines = dressed.lines.filter((each, index) => index === 0 || each === name);
    // As big as the name beside it, and a bit smaller under it, so the name stays what's seen first
    const size = Math.round((name?.size ?? DEFAULT_NAME_SIZE) * (isStacked ? STACKED_NUMBER : 1));
    dressed.bigNumber = { ...dressed.bigNumber, enabled: true, ...words.bigNumber, size, color: ink, labelColor: muted, ...style(BIG_WEIGHT) };
  }
  if (words.chips) {
    dressed.chips = { ...dressed.chips, enabled: true, items: words.chips, color: ink, fill: ink, fillOpacity: QUIET_FILL, ...style(SMALL_WEIGHT) };
  }
  return dressed;
}

const line = (text: string, size: number, color: string, extra: Partial<CardLine> = {}) => cardLine({ text, size, color, ...extra });

/** A soft shadow under an avatar, and a glow behind text on a picture so it reads on any part of it. */
const SOFT_SHADOW: CardShadow = { color: '#000000', opacity: 18, blur: 32, x: 0, y: 10 };
/** Room around a stacked look without a panel, which can go closer to the edges. */
const STACKED_SPACING = { inset: 20, padding: 24, avatarGap: 20, lineGap: 6 };
const TEXT_GLOW: CardShadow = { color: '#000000', opacity: 45, blur: 18, x: 0, y: 2 };

/** Ready-made looks to start from. The first is the card new ones get; the others change what makes them different from it. */
export function cardPresets(words: CardWords): CardPreset[] {
  return looks(words).map((preset) => ({ ...preset, card: dress(preset.card, preset.swatch, words) }));
}

function looks({ label, member }: CardWords): CardPreset[] {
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
    size: base.size,
    progress: base.progress,
    chips: base.chips,
    bigNumber: base.bigNumber,
    corner: base.corner,
  });

  return [
    { id: 'frosted', swatch: ['#f9a8d4', '#c4b5fd'], card: base },
    {
      id: 'minimal',
      swatch: ['#f8fafc', '#cbd5e1'],
      card: make({
        background: { color: '#f8fafc', color2: '#e2e8f0', angle: 135 },
        decor: { type: 'none' },
        spacing: { padding: 56, avatarGap: 56, lineGap: 4 },
        panel: { enabled: false, blur: 0, border: false, shadow: false },
        avatar: { size: 240, radius: 48, ring: false, shadowStyle: SOFT_SHADOW },
        lines: [
          line(member, 22, '#64748b', { weight: 600, uppercase: true, spacing: 4 }),
          line('{user.name}', 76, '#0f172a', { weight: 800, spacing: -2, lineHeight: 115 }),
          line('@{user.username}', 32, '#64748b', { weight: 500 }),
        ],
      }),
    },
    {
      id: 'midnight',
      swatch: ['#111827', '#f9a8d4'],
      card: make({
        background: { color: '#111827', color2: '#1e1b2e', angle: 135 },
        decor: { type: 'none' },
        spacing: { padding: 56, avatarGap: 56, lineGap: 4 },
        panel: { enabled: false, blur: 0, border: false, shadow: false },
        avatar: { size: 240, radius: 100, ring: false, shadow: false },
        lines: [
          line(label, 22, '#f9a8d4', { weight: 700, uppercase: true, spacing: 4 }),
          line('{user.name}', 76, '#ffffff', { weight: 800, spacing: -2, lineHeight: 115 }),
          line('@{user.username}', 32, '#9ca3af', { weight: 500 }),
        ],
      }),
    },
    {
      id: 'pastel',
      swatch: ['#fbcfe8', '#ddd6fe'],
      card: make({
        background: { color: '#fbcfe8', color2: '#ddd6fe', angle: 135 },
        decor: { type: 'none' },
        spacing: { inset: 32, padding: 44, avatarGap: 44, lineGap: 8 },
        panel: { color: '#ffffff', opacity: 92, radius: 40, blur: 0, border: false, shadowStyle: { color: '#7c3aed', opacity: 18, blur: 40, x: 0, y: 12 } },
        avatar: { size: 220, radius: 100, ring: false, shadowStyle: SOFT_SHADOW },
        lines: [
          badgeLine(label, 20, '#f472b6', { font: 'nunito', weight: 800, uppercase: true, spacing: 3 }),
          line('{user.name}', 68, '#3b2a4a', { font: 'nunito', weight: 800, lineHeight: 120 }),
          line('@{user.username}', 30, '#8b7a99', { font: 'nunito', weight: 700 }),
        ],
      }),
    },
    {
      id: 'banner',
      swatch: ['#1f2937', '#93c5fd'],
      card: make({
        background: { type: 'image', image: 'userBanner', color: '#1f2937', color2: '#4c1d95', angle: 135, dim: 55, fallback: 'avatar' },
        decor: { type: 'none' },
        spacing: { padding: 56, avatarGap: 48, lineGap: 4 },
        panel: { enabled: false, blur: 0, border: false, shadow: false },
        avatar: { size: 230, radius: 100, ringColor: '#ffffff', shadowStyle: SOFT_SHADOW },
        lines: [
          line(label, 22, '#ffffff', { weight: 700, uppercase: true, spacing: 4, opacity: 85, shadow: true, shadowStyle: TEXT_GLOW }),
          line('{user.name}', 76, '#ffffff', { weight: 800, spacing: -2, lineHeight: 115, shadow: true, shadowStyle: TEXT_GLOW }),
          line('@{user.username}', 32, '#e5e7eb', { weight: 500, shadow: true, shadowStyle: TEXT_GLOW }),
        ],
      }),
    },
    {
      id: 'nightSky',
      swatch: ['#0b1026', '#a5b4fc'],
      card: make({
        layout: 'stack',
        background: { color: '#0b1026', color2: '#1e1b4b', angle: 180 },
        decor: { type: 'sparkles', color: '#e0e7ff', opacity: 45, size: 110 },
        spacing: STACKED_SPACING,
        panel: { enabled: false, blur: 0, border: false, shadow: false },
        avatar: { size: 140, radius: 100, ringColor: '#c7d2fe', shadow: false },
        lines: [
          line(label, 20, '#a5b4fc', { font: 'space-grotesk', weight: 500, uppercase: true, spacing: 10 }),
          line('{user.name}', 68, '#ffffff', { font: 'space-grotesk', weight: 700, lineHeight: 120 }),
        ],
      }),
    },
    {
      id: 'sunset',
      swatch: ['#fb923c', '#db2777'],
      card: make({
        layout: 'stack',
        background: { color: '#fb923c', color2: '#db2777', angle: 160 },
        decor: { type: 'none' },
        spacing: STACKED_SPACING,
        panel: { enabled: false, blur: 0, border: false, shadow: false },
        avatar: { size: 140, radius: 100, ringColor: '#ffffff', shadowStyle: SOFT_SHADOW },
        lines: [
          line(label, 20, '#ffffff', { font: 'poppins', weight: 600, uppercase: true, spacing: 8, opacity: 85 }),
          line('{user.name}', 72, '#ffffff', { font: 'playfair-display', weight: 700, lineHeight: 120 }),
        ],
      }),
    },
    {
      id: 'elegant',
      swatch: ['#1c1917', '#d4af37'],
      card: make({
        layout: 'stack',
        background: { color: '#1c1917', color2: '#292524', angle: 160 },
        decor: { type: 'none' },
        spacing: { padding: 36, avatarGap: 20, lineGap: 6 },
        panel: { color: '#000000', opacity: 0, radius: 20, blur: 0, borderColor: '#d4af37', borderOpacity: 60, borderWidth: 1, shadow: false },
        avatar: { size: 120, radius: 100, ringColor: '#d4af37', shadow: false },
        lines: [
          line(label, 18, '#d4af37', { font: 'lora', weight: 600, uppercase: true, spacing: 8 }),
          line('{user.name}', 58, '#faf5e6', { font: 'playfair-display', weight: 700, lineHeight: 120 }),
        ],
      }),
    },
  ];
}

/**
 * A card's look without what it says, which stays the same in every language. As plain JSON, like a saved card, which has no fields that
 * are undefined.
 */
const lookOf = (saved: Card): unknown => {
  const card = completeCard(saved);
  return JSON.parse(
    JSON.stringify({
      ...card,
      lines: card.lines.map((line) => ({ ...line, text: '' })),
      progress: { ...card.progress, label: '', value: '', max: '' },
      bigNumber: { ...card.bigNumber, value: '', label: '' },
      chips: { ...card.chips, items: card.chips.items.map(() => '') },
    }),
  );
};

/**
 * The preset a card was made from, if only its words were changed since, or null for a card of its own.
 * @param words The words of its kind of message, whose parts its looks have on.
 */
export function presetOf(card: Card, words: CardWords): CardPresetId | null {
  const look = lookOf(card);
  // Compared whatever order the fields are in, as the database keeps them in its own
  return cardPresets(words).find((preset) => isDeepStrictEqual(lookOf(preset.card), look))?.id ?? null;
}
