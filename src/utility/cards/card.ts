/**
 * A drawn card: a picture the bot draws for each member, like a welcome card with their avatar and name. Everything about its look is
 * saved, and the dashboard's designer changes it. The bot checks what's sent with {@link CARD_RANGES} and the lists here.
 */

/** The messages that can have cards. A custom message has no member, so its cards are about the server. */
export const CARD_KINDS = ['welcome', 'leave', 'levelUp', 'weekly', 'monthly', 'round', 'birthday', 'custom'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** The shapes a card can have, and how big each is drawn, in pixels. */
export const CARD_SIZES = {
  wide: { width: 1000, height: 400 },
  tall: { width: 1000, height: 560 },
  square: { width: 800, height: 800 },
} as const;
export type CardSizeId = keyof typeof CARD_SIZES;
export const CARD_SIZE_IDS = Object.keys(CARD_SIZES) as CardSizeId[];
/** The shape new cards have, and the one cards had before there were others. */
export const CARD_SIZE = CARD_SIZES.wide;

/** Where the avatar is: left of the text, right of it, above it or below it. */
export const CARD_LAYOUTS = ['row', 'row-reverse', 'stack', 'stack-reverse'] as const;
export const CARD_BACKGROUNDS = ['color', 'gradient', 'image'] as const;
/** Where an image background comes from: a link can have placeholders, like {user.avatar}. */
export const CARD_IMAGES = ['userBanner', 'userAvatar', 'serverBanner', 'serverIcon', 'url'] as const;
/** What's drawn when an image background has no image, like for a member without a banner: their avatar, blurred, or the gradient. */
export const CARD_FALLBACKS = ['avatar', 'gradient'] as const;
export const CARD_DECORS = ['none', 'sparkles', 'dots', 'stripes', 'grid', 'waves', 'bokeh'] as const;
export const BORDER_STYLES = ['solid', 'dashed', 'dotted'] as const;
/** What the avatar shows: the member, the server's icon, or a picture from a link, which can have placeholders. */
export const CARD_AVATAR_IMAGES = ['user', 'serverIcon', 'url'] as const;
/** What the small picture in a corner shows. */
export const CARD_CORNER_IMAGES = ['serverIcon', 'userAvatar', 'url'] as const;
export const CARD_CORNERS = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const;
/** How full the progress bar is: how far the member is to their next level, or two numbers, like {memberCount} of 1000. */
export const CARD_PROGRESS_SOURCES = ['level', 'numbers'] as const;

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
    image: (typeof CARD_AVATAR_IMAGES)[number];
    /** The link of a picture from a link, which can be a placeholder like {server.icon}. */
    url: string;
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
  size: CardSizeId;
  /** A bar under the text that fills up, like the way to the next level, with a line of text under it. */
  progress: {
    enabled: boolean;
    source: (typeof CARD_PROGRESS_SOURCES)[number];
    /** For two numbers: how far it is and where it's full, each with placeholders. */
    value: string;
    max: string;
    /** Under the bar, with placeholders. None when empty. */
    label: string;
    height: number;
    /** How round its ends are, in percent. */
    radius: number;
    /** What's filled goes from one color to the other. */
    color: string;
    color2: string;
    trackColor: string;
    trackOpacity: number;
    font: CardFontId;
    weight: number;
    labelSize: number;
    labelColor: string;
  };
  /** Small pills in a row under the text, like 'Level 12' or 'Rank #3'. One that's empty once filled in is left out. */
  chips: {
    enabled: boolean;
    items: string[];
    size: number;
    font: CardFontId;
    weight: number;
    color: string;
    fill: string;
    fillOpacity: number;
    radius: number;
  };
  /** A large number at the side, like the level or the rank, with a small label under it. */
  bigNumber: {
    enabled: boolean;
    value: string;
    label: string;
    size: number;
    labelSize: number;
    font: CardFontId;
    weight: number;
    color: string;
    labelColor: string;
  };
  /** A small picture in a corner, like the server's icon or a logo. */
  corner: {
    enabled: boolean;
    image: (typeof CARD_CORNER_IMAGES)[number];
    url: string;
    position: (typeof CARD_CORNERS)[number];
    size: number;
    radius: number;
    opacity: number;
  };
}

/** The most lines a card has, and how long each can be. */
export const MAX_CARD_LINES = 4;
export const MAX_CARD_LINE_LENGTH = 120;
/** The most chips a card has, which also fit in a row on the narrowest card. */
export const MAX_CARD_CHIPS = 4;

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
  progressHeight: [6, 48],
  textSize: [12, 48],
  bigNumberSize: [36, 160],
  cornerSize: [32, 200],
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
  panel: { enabled: true, color: '#ffffff', opacity: 50, radius: 44, blur: 6, border: true, ...BORDER, shadow: true, shadowStyle: { ...PANEL_SHADOW } },
  avatar: {
    enabled: true,
    image: 'user',
    url: '',
    radius: 32,
    size: 220,
    ring: true,
    ringColor: '#ffffff',
    shadow: true,
    shadowStyle: { ...AVATAR_SHADOW },
  },
  spacing: { ...DEFAULT_SPACING, lineGap: 6 },
  lines: [
    badgeLine(label, 22, '#ffffff', { font: 'poppins', weight: 600, color: '#111827', badgeOpacity: 70 }),
    cardLine({ text: '{user.name}', size: 68, lineHeight: 120, font: 'poppins', weight: 700, color: '#17151e' }),
    cardLine({ text: '@{user.username}', size: 30, lineHeight: 125, font: 'poppins', weight: 600, color: '#17151e', opacity: 65 }),
  ],
  ...cardExtras(),
});

/** The parts a card can have besides its lines, all off, and the shape new cards have. Cards saved before they existed get these. */
export const cardExtras = (): Pick<Card, 'size' | 'progress' | 'chips' | 'bigNumber' | 'corner'> => ({
  size: 'wide',
  progress: {
    enabled: false,
    source: 'level',
    value: '',
    max: '',
    label: '',
    height: 18,
    radius: 100,
    color: '#f472b6',
    color2: '#a78bfa',
    trackColor: '#ffffff',
    trackOpacity: 45,
    font: 'poppins',
    weight: 600,
    labelSize: 20,
    labelColor: '#1f1b2e',
  },
  chips: { enabled: false, items: [], size: 18, font: 'poppins', weight: 600, color: '#1f1b2e', fill: '#ffffff', fillOpacity: 70, radius: 100 },
  bigNumber: { enabled: false, value: '', label: '', size: 96, labelSize: 20, font: 'poppins', weight: 800, color: '#1f1b2e', labelColor: '#1f1b2e' },
  corner: { enabled: false, image: 'serverIcon', url: '', position: 'topRight', size: 64, radius: 100, opacity: 100 },
});

/**
 * A saved card with what it doesn't have yet, like one saved before progress bars, which have them off. Its avatar shows the member,
 * like all did then.
 */
export function completeCard(card: Card): Card {
  const extras = cardExtras();
  const saved = card as Partial<Card>;
  return {
    ...card,
    avatar: { ...card.avatar, image: (card.avatar as Partial<Card['avatar']>).image ?? 'user', url: (card.avatar as Partial<Card['avatar']>).url ?? '' },
    size: saved.size ?? extras.size,
    progress: { ...extras.progress, ...saved.progress },
    chips: { ...extras.chips, ...saved.chips },
    bigNumber: { ...extras.bigNumber, ...saved.bigNumber },
    corner: { ...extras.corner, ...saved.corner },
  };
}

/** What the parts a card doesn't have yet say once they're switched on, so there's something to see right away. */
export interface CardStarts {
  progress: Pick<Card['progress'], 'source' | 'value' | 'max' | 'label'>;
  bigNumber: Pick<Card['bigNumber'], 'value' | 'label'>;
  chips: string[];
}

/** Everything the designer offers, which the dashboard gets from the API, as it can't load the bot's code. */
export const CARD_OPTIONS = {
  size: CARD_SIZE,
  sizes: CARD_SIZES,
  avatarImages: CARD_AVATAR_IMAGES,
  cornerImages: CARD_CORNER_IMAGES,
  corners: CARD_CORNERS,
  progressSources: CARD_PROGRESS_SOURCES,
  maxChips: MAX_CARD_CHIPS,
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
/** What a page offers, which is less of some for a message that isn't about a member. */
export type CardOptions = Omit<typeof CARD_OPTIONS, 'images' | 'avatarImages' | 'cornerImages' | 'progressSources'> & {
  images: readonly (typeof CARD_IMAGES)[number][];
  avatarImages: readonly (typeof CARD_AVATAR_IMAGES)[number][];
  cornerImages: readonly (typeof CARD_CORNER_IMAGES)[number][];
  progressSources: readonly (typeof CARD_PROGRESS_SOURCES)[number][];
};

/** A picture of a card that couldn't be loaded, which it's drawn without. */
export type CardProblem = 'background' | 'avatar' | 'corner';

/**
 * The texts of a card, whose placeholders are filled in, of the parts it shows. A bar showing the way to the next level asks for the level,
 * which has the member's XP looked up.
 */
export function cardTexts(saved: Card): string[] {
  const card = completeCard(saved);
  const { progress, chips, bigNumber, corner } = card;
  return [
    ...card.lines.map((line) => line.text),
    ...(card.background.type === 'image' && card.background.image === 'url' ? [card.background.url] : []),
    ...(card.avatar.enabled && card.avatar.image === 'url' ? [card.avatar.url] : []),
    ...(progress.enabled ? [progress.label, ...(progress.source === 'numbers' ? [progress.value, progress.max] : ['{user.level}'])] : []),
    ...(chips.enabled ? chips.items : []),
    ...(bigNumber.enabled ? [bigNumber.value, bigNumber.label] : []),
    ...(corner.enabled && corner.image === 'url' ? [corner.url] : []),
  ];
}
