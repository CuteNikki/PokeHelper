/**
 * A drawn card: a picture the bot draws for each member, like a welcome card with their avatar and name. Everything about its look is
 * saved, and the dashboard's designer changes it. The bot checks what's sent with {@link CARD_RANGES} and the lists here.
 */

/** How big a card is drawn, in pixels. A card of another shape would have its own. */
export const CARD_SIZE = { width: 1000, height: 400 } as const;

/** Where the avatar is: left of the text, right of it, above it or below it. */
export const CARD_LAYOUTS = ['row', 'row-reverse', 'stack', 'stack-reverse'] as const;
export const CARD_BACKGROUNDS = ['color', 'gradient', 'image'] as const;
/** Where an image background comes from: a link can have placeholders, like {user.avatar}. */
export const CARD_IMAGES = ['userBanner', 'userAvatar', 'serverBanner', 'serverIcon', 'url'] as const;
/** What's drawn when an image background has no image, like for a member without a banner: their avatar, blurred, or the gradient. */
export const CARD_FALLBACKS = ['avatar', 'gradient'] as const;
export const CARD_DECORS = ['none', 'sparkles', 'dots', 'stripes', 'grid', 'waves', 'bokeh'] as const;
export const BORDER_STYLES = ['solid', 'dashed', 'dotted'] as const;

/**
 * The fonts a card can use, which come with the bot in fonts/cards, with the weights each has. Inter also has other alphabets, like
 * Cyrillic and Greek; the others only Latin, and a letter they don't have is drawn in Inter.
 */
export const CARD_FONTS = [
  { id: 'inter', name: 'Inter', weights: [400, 500, 600, 700, 800] },
  { id: 'poppins', name: 'Poppins', weights: [400, 500, 600, 700, 800] },
  { id: 'montserrat', name: 'Montserrat', weights: [400, 500, 600, 700, 800] },
  { id: 'nunito', name: 'Nunito', weights: [400, 600, 700, 800] },
  { id: 'oswald', name: 'Oswald', weights: [400, 500, 700] },
  { id: 'space-grotesk', name: 'Space Grotesk', weights: [400, 500, 700] },
  { id: 'playfair-display', name: 'Playfair Display', weights: [400, 600, 700, 900] },
  { id: 'lora', name: 'Lora', weights: [400, 600, 700] },
  { id: 'jetbrains-mono', name: 'JetBrains Mono', weights: [400, 500, 700] },
  { id: 'bebas-neue', name: 'Bebas Neue', weights: [400] },
  { id: 'pacifico', name: 'Pacifico', weights: [400] },
  { id: 'caveat', name: 'Caveat', weights: [400, 700] },
] as const satisfies readonly { id: string; name: string; weights: readonly number[] }[];

export type CardFontId = (typeof CARD_FONTS)[number]['id'];
export const CARD_FONT_IDS = CARD_FONTS.map((font) => font.id);

export const cardFont = (id: string) => CARD_FONTS.find((font) => font.id === id) ?? CARD_FONTS[0];

/** The weight a font has that's closest to the one asked for. */
export const nearestWeight = (font: string, weight: number) =>
  (cardFont(font).weights as readonly number[]).reduce((best, each) => (Math.abs(each - weight) < Math.abs(best - weight) ? each : best));

/** A soft shadow. Its offsets and blur are in pixels, its opacity in percent. */
export interface CardShadow {
  color: string;
  opacity: number;
  blur: number;
  x: number;
  y: number;
}

export interface CardLine {
  /** With placeholders, filled in for each member. */
  text: string;
  size: number;
  font: CardFontId;
  /** One of the font's weights. */
  weight: number;
  italic: boolean;
  uppercase: boolean;
  /** How high the line is, in percent of its size. A badge goes by its own padding instead. */
  lineHeight: number;
  /** Space between the letters, in pixels, which can be less than none. */
  spacing: number;
  /** An outline around the letters, in pixels, none for 0. */
  outlineWidth: number;
  outlineColor: string;
  color: string;
  /** Of the whole line, with its badge, in percent. */
  opacity: number;
  /** Whether the text is on a badge. */
  badge: boolean;
  badgeColor: string;
  badgeOpacity: number;
  /** How round the badge's corners are, in percent: 0 is square, 100 fully round. */
  badgeRadius: number;
  /** Space left and right of the text on a badge, in percent of the text's size. */
  badgePaddingX: number;
  /** Space above and below it, the same way. */
  badgePaddingY: number;
  /** A shadow behind the text, or behind the badge when it has one. */
  shadow: boolean;
  shadowStyle: CardShadow;
}

export interface Card {
  layout: (typeof CARD_LAYOUTS)[number];
  background: {
    type: (typeof CARD_BACKGROUNDS)[number];
    color: string;
    /** Where the gradient ends, which a missing image falls back to as well. */
    color2: string;
    angle: number;
    image: (typeof CARD_IMAGES)[number];
    url: string;
    blur: number;
    /** How much darker the image is drawn, in percent. */
    dim: number;
    fallback: (typeof CARD_FALLBACKS)[number];
  };
  /** A pattern over the background, under the panel. */
  decor: {
    type: (typeof CARD_DECORS)[number];
    color: string;
    opacity: number;
    /** How big its shapes are, in percent. */
    size: number;
    /** How far apart they are, in percent. */
    spacing: number;
    /** How the dots, stripes, grid and waves are turned, in degrees. */
    angle: number;
    blur: number;
  };
  /** The box the avatar and text are on. */
  panel: {
    enabled: boolean;
    color: string;
    opacity: number;
    radius: number;
    /** How blurred what's behind it is, like frosted glass, none for 0. */
    blur: number;
    border: boolean;
    borderColor: string;
    borderOpacity: number;
    borderWidth: number;
    borderStyle: (typeof BORDER_STYLES)[number];
    shadow: boolean;
    shadowStyle: CardShadow;
  };
  avatar: {
    enabled: boolean;
    /** How round it is, in percent: 0 is square, 100 a circle. */
    radius: number;
    size: number;
    ring: boolean;
    ringColor: string;
    shadow: boolean;
    shadowStyle: CardShadow;
  };
  /** Room between things, in pixels. */
  spacing: {
    /** Between the card's edge and the panel. */
    inset: number;
    /** Between the panel's edge and what's on it. */
    padding: number;
    /** Between the avatar and the text. */
    avatarGap: number;
    /** Between the lines. */
    lineGap: number;
  };
  lines: CardLine[];
}

/** The most lines a card has, and how long each can be. */
export const MAX_CARD_LINES = 4;
export const MAX_CARD_LINE_LENGTH = 120;

/** The smallest and biggest each number can be, as [min, max]. */
export const CARD_RANGES = {
  angle: [0, 360],
  backgroundBlur: [0, 40],
  dim: [0, 90],
  decorOpacity: [5, 100],
  decorSize: [20, 300],
  decorSpacing: [30, 300],
  decorAngle: [0, 179],
  decorBlur: [0, 20],
  opacity: [0, 100],
  panelRadius: [0, 80],
  panelBlur: [0, 40],
  borderWidth: [1, 12],
  avatarRadius: [0, 100],
  avatarSize: [80, 300],
  inset: [0, 100],
  padding: [16, 120],
  avatarGap: [0, 120],
  lineGap: [0, 60],
  lineSize: [16, 90],
  lineHeight: [90, 250],
  letterSpacing: [-5, 30],
  outlineWidth: [0, 12],
  lineOpacity: [10, 100],
  badgeRadius: [0, 100],
  badgePaddingX: [0, 200],
  badgePaddingY: [0, 150],
  shadowOpacity: [0, 100],
  shadowBlur: [0, 60],
  shadowOffset: [-40, 40],
} as const satisfies Record<string, readonly [number, number]>;

export const PANEL_SHADOW: CardShadow = { color: '#000000', opacity: 30, blur: 40, x: 0, y: 14 };
export const AVATAR_SHADOW: CardShadow = { color: '#000000', opacity: 35, blur: 28, x: 0, y: 10 };
export const LINE_SHADOW: CardShadow = { color: '#000000', opacity: 40, blur: 10, x: 0, y: 2 };

export const DEFAULT_SPACING: Card['spacing'] = { inset: 40, padding: 48, avatarGap: 48, lineGap: 14 };
const BORDER = { borderColor: '#ffffff', borderOpacity: 50, borderWidth: 2, borderStyle: 'solid' } as const;

/** How bright a color looks, from 0 to 255. */
export function brightness(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  // The weights of red, green and blue in how bright they look
  return (((value >> 16) & 255) * 299 + ((value >> 8) & 255) * 587 + (value & 255) * 114) / 1000;
}

/** How bright a fill can be for white text on it to read well. */
const LIGHT_FILL = 158;

/** Dark or white text, whichever reads better on a color. */
export const textColorOn = (hex: string) => (brightness(hex) > LIGHT_FILL ? '#111827' : '#ffffff');

/** A plain line, with what's different about it. */
export const cardLine = (extra: Partial<CardLine> = {}): CardLine => ({
  text: '',
  size: 32,
  font: 'inter',
  weight: 400,
  italic: false,
  uppercase: false,
  lineHeight: 135,
  spacing: 0,
  outlineWidth: 0,
  outlineColor: '#000000',
  color: '#1f1b2e',
  opacity: 100,
  badge: false,
  badgeColor: '#1f1b2e',
  badgeOpacity: 100,
  badgeRadius: 100,
  badgePaddingX: 80,
  badgePaddingY: 38,
  shadow: false,
  shadowStyle: { ...LINE_SHADOW },
  ...extra,
});

/** How far apart a badge's letters are, in parts of its size. */
const BADGE_LETTER_SPACING = 0.12;

/** A line on a badge of a color, with text that reads well on it. */
export const badgeLine = (text: string, size: number, fill: string, extra: Partial<CardLine> = {}): CardLine =>
  cardLine({ text, size, weight: 700, spacing: Math.round(size * BADGE_LETTER_SPACING), badge: true, badgeColor: fill, color: textColorOn(fill), ...extra });

/**
 * The card new ones start with: the member's banner behind a frosted panel, with their avatar, a badge saying what it's for, like
 * WELCOME, and their name.
 */
export const defaultCard = (label: string): Card => ({
  layout: 'row',
  background: {
    type: 'image',
    color: '#f9a8d4',
    color2: '#c4b5fd',
    angle: 135,
    image: 'userBanner',
    url: '',
    blur: 0,
    dim: 0,
    fallback: 'avatar',
  },
  decor: { type: 'sparkles', color: '#ffffff', opacity: 70, size: 100, spacing: 100, angle: 0, blur: 0 },
  panel: { enabled: true, color: '#ffffff', opacity: 50, radius: 64, blur: 6, border: true, ...BORDER, shadow: true, shadowStyle: { ...PANEL_SHADOW } },
  avatar: { enabled: true, radius: 44, size: 200, ring: true, ringColor: '#ffffff', shadow: true, shadowStyle: { ...AVATAR_SHADOW } },
  spacing: { ...DEFAULT_SPACING, lineGap: 6 },
  lines: [
    badgeLine(label, 24, '#ffffff', { font: 'poppins', weight: 600, color: '#111827', opacity: 80, shadow: true }),
    cardLine({ text: '{user.name}', size: 54, lineHeight: 125, font: 'poppins', weight: 700, shadow: true }),
    cardLine({ text: '@{user.username}', size: 30, lineHeight: 125, font: 'poppins', weight: 600, opacity: 65, shadow: true }),
  ],
});

/** Everything the designer offers, which the dashboard gets from the API, as it can't load the bot's code. */
export const CARD_OPTIONS = {
  size: CARD_SIZE,
  layouts: CARD_LAYOUTS,
  backgrounds: CARD_BACKGROUNDS,
  images: CARD_IMAGES,
  fallbacks: CARD_FALLBACKS,
  decors: CARD_DECORS,
  borderStyles: BORDER_STYLES,
  fonts: CARD_FONTS,
  ranges: CARD_RANGES,
  maxLines: MAX_CARD_LINES,
  maxLineLength: MAX_CARD_LINE_LENGTH,
};
export type CardOptions = typeof CARD_OPTIONS;

/** A picture of a card that couldn't be loaded, which it's drawn without. */
export type CardProblem = 'background' | 'avatar';

/** The texts of a card, whose placeholders are filled in. */
export const cardTexts = (card: Card) => [...card.lines.map((line) => line.text), ...(card.background.image === 'url' ? [card.background.url] : [])];
