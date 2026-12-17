import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { createCanvas, GlobalFonts, type Image, loadImage, type SKRSContext2D } from '@napi-rs/canvas';

import { type Card, type CardLine, CARD_RANGES, cardFont, type CardProblem, type CardShadow, nearestWeight } from 'utility/cards/card';
import { fetchPicture } from 'utility/cards/safeFetch';
import { MINUTE } from 'utility/duration';

/** A card with everything filled in for one member: its size, the pictures it draws, and its texts with their placeholders' values. */
export interface ResolvedCard extends Pick<Card, 'layout' | 'decor' | 'panel' | 'spacing' | 'lines'> {
  width: number;
  height: number;
  background: Omit<Card['background'], 'image' | 'url' | 'fallback'> & {
    /** None when there's no picture at all, where the gradient stands in. */
    imageUrl: string | null;
  };
  /** Its picture is none when it has none, like a server without an icon, which shows a plain color. */
  avatar: Omit<Card['avatar'], 'image' | 'url'> & { url: string | null };
  /** How full the bar is, from 0 to 1. */
  progress: Omit<Card['progress'], 'source' | 'value' | 'max'> & { fraction: number };
  chips: Card['chips'];
  bigNumber: Card['bigNumber'];
  corner: Omit<Card['corner'], 'image' | 'url'> & { url: string | null };
}

const FONT_FOLDER = join(process.cwd(), 'fonts', 'cards');
/** Inter's other alphabets, each its own family, which the font list puts together. */
const INTER_ALPHABETS: Record<string, string> = {
  latin: 'Inter',
  'latin-ext': 'Inter LatinExt',
  cyrillic: 'Inter Cyrillic',
  greek: 'Inter Greek',
  vietnamese: 'Inter Vietnamese',
};
const FONT_FILE = /^(.+?)-(latin-ext|latin|cyrillic|greek|vietnamese)-\d+-normal\.woff2$/;

let fontsLoaded = false;

/**
 * Load the cards' fonts, once. Inter's alphabets all call themselves Inter inside, so the first file of a weight would win: the Latin ones
 * go first, or Latin text would be drawn in another font.
 */
function loadFonts() {
  if (fontsLoaded) return;
  const isLatin = (file: string) => file.includes('-latin-') && !file.includes('-latin-ext-');
  const files = readdirSync(FONT_FOLDER)
    .filter((file) => FONT_FILE.test(file))
    .toSorted((a, b) => Number(isLatin(b)) - Number(isLatin(a)) || a.localeCompare(b));
  for (const file of files) {
    const [, id = '', alphabet = ''] = FONT_FILE.exec(file)!;
    GlobalFonts.registerFromPath(join(FONT_FOLDER, file), id === 'inter' ? INTER_ALPHABETS[alphabet] : cardFont(id).name);
  }
  fontsLoaded = true;
}

/** After the card's font: Inter's alphabets, then emoji, which the bot has its own font for, and whatever the system has. */
const FALLBACK_FONTS = [...Object.values(INTER_ALPHABETS), 'EmojiFallback', 'Noto Color Emoji', 'Noto Sans CJK JP']
  .map((name) => `"${name}"`)
  .join(', ')
  .concat(', sans-serif');

const rgba = (hex: string, opacity: number) => {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${opacity / 100})`;
};

/** How long a loaded picture is kept, so drawing a card again while it's designed doesn't download it again. */
const PICTURE_KEPT = { time: 5 * MINUTE, count: 30 };
const pictures = new Map<string, { image: Promise<Image>; at: number }>();

/** A picture, downloaded once for a while, also when several cards ask for it at the same time. One that failed is tried again next time. */
function picture(url: string): Promise<Image> {
  const now = Date.now();
  const kept = pictures.get(url);
  if (kept && now - kept.at < PICTURE_KEPT.time) return kept.image;
  const image = fetchPicture(url).then((data) => loadImage(data));
  pictures.delete(url);
  pictures.set(url, { image, at: now });
  if (pictures.size > PICTURE_KEPT.count) pictures.delete(pictures.keys().next().value!);
  image.catch(() => pictures.get(url)?.image === image && pictures.delete(url));
  return image;
}

async function load(url: string | null, what: CardProblem, problems: CardProblem[]): Promise<Image | null> {
  if (!url) return null;
  try {
    return await picture(url);
  } catch {
    problems.push(what);
    return null;
  }
}

const DEGREES = Math.PI / 180;

function drawBackground(context: SKRSContext2D, card: ResolvedCard, image: Image | null) {
  const { width, height, background } = card;
  // The color or gradient, which also stands in for a picture that's missing
  if (background.type === 'color') {
    context.fillStyle = background.color;
  } else {
    const angle = background.angle * DEGREES;
    const half = (Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle))) / 2;
    const dx = Math.sin(angle) * half;
    const dy = -Math.cos(angle) * half;
    const gradient = context.createLinearGradient(width / 2 - dx, height / 2 - dy, width / 2 + dx, height / 2 + dy);
    gradient.addColorStop(0, background.color);
    gradient.addColorStop(1, background.color2);
    context.fillStyle = gradient;
  }
  context.fillRect(0, 0, width, height);

  if (background.type !== 'image') return;
  if (image) {
    // Blurring brings in see-through edges, so it's drawn bigger by the blur on each side
    const margin = background.blur * 2;
    const scale = Math.max((width + margin * 2) / image.width, (height + margin * 2) / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    context.save();
    if (background.blur > 0) context.filter = `blur(${background.blur}px)`;
    context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    context.restore();
  }
  if (background.dim > 0) {
    context.fillStyle = rgba('#000000', background.dim);
    context.fillRect(0, 0, width, height);
  }
}

/** Where the sparkles are on a card, as x, y and size, the same each time so a card always looks the same. */
const SPARKLES: [number, number, number][] = [
  [70, 26, 14],
  [250, 20, 8],
  [520, 30, 12],
  [760, 22, 9],
  [940, 58, 16],
  [982, 190, 8],
  [950, 342, 13],
  [800, 378, 9],
  [560, 372, 14],
  [330, 382, 8],
  [120, 366, 12],
  [24, 244, 9],
  [30, 118, 7],
  [310, 118, 9],
  [690, 302, 11],
  [880, 132, 8],
  [430, 290, 6],
  [610, 110, 7],
];

/** Where the soft circles are, as x, y and radius. */
const BOKEH: [number, number, number][] = [
  [90, 70, 46],
  [210, 330, 30],
  [330, 60, 22],
  [470, 350, 52],
  [600, 40, 34],
  [700, 320, 26],
  [820, 90, 58],
  [930, 300, 40],
  [960, 40, 20],
  [40, 230, 24],
  [560, 210, 18],
  [150, 190, 16],
];

/** The sizes of the patterns at 100%, in pixels. */
const PATTERN = {
  dotStep: 40,
  dotRadius: 3.5,
  stripeStep: 44,
  stripeWidth: 12,
  gridStep: 48,
  gridWidth: 2,
  waveStep: 36,
  waveWidth: 3,
  waveHeight: 10,
  waveLength: 90,
  waveSegment: 6,
  /** How far a turned pattern reaches past the corners. */
  reach: 60,
  /** The small dot next to each sparkle, in parts of the sparkle: where it is and how big. */
  companion: { x: 1.6, y: 0.9, size: 0.18, min: 1.5 },
};

/** A four-pointed sparkle. */
function sparkle(context: SKRSContext2D, x: number, y: number, r: number) {
  context.beginPath();
  context.moveTo(x, y - r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.quadraticCurveTo(x, y, x, y + r);
  context.quadraticCurveTo(x, y, x - r, y);
  context.quadraticCurveTo(x, y, x, y - r);
  context.fill();
}

/** Scale the fixed spots to a card of another size than they were placed on. */
const spotScale = (card: ResolvedCard) => ({ x: card.width / CARD_SPOTS.width, y: card.height / CARD_SPOTS.height });
/** The size the sparkles and circles were placed on. */
const CARD_SPOTS = { width: 1000, height: 400 };

function drawDecor(context: SKRSContext2D, card: ResolvedCard) {
  const { type, color, opacity, size, spacing, angle, blur } = card.decor;
  if (type === 'none') return;
  const scale = size / 100;
  const gap = spacing / 100;
  const spots = spotScale(card);

  context.save();
  if (blur > 0) context.filter = `blur(${blur}px)`;
  context.fillStyle = rgba(color, opacity);
  context.strokeStyle = rgba(color, opacity);

  if (type === 'sparkles') {
    const { companion } = PATTERN;
    for (const [sx, sy, r] of SPARKLES) {
      const [x, y] = [sx * spots.x, sy * spots.y];
      sparkle(context, x, y, r * scale);
      // A tiny dot beside each makes them look scattered rather than placed
      context.beginPath();
      context.arc(x + r * scale * companion.x, y + r * scale * companion.y, Math.max(companion.min, r * scale * companion.size), 0, Math.PI * 2);
      context.fill();
    }
  } else if (type === 'bokeh') {
    for (const [x, y, r] of BOKEH) {
      context.beginPath();
      context.arc(x * spots.x, y * spots.y, r * scale, 0, Math.PI * 2);
      context.fill();
    }
  } else {
    // Drawn on a plane turned around the card's middle, big enough to still cover its corners
    const reach = Math.hypot(card.width, card.height) / 2 + PATTERN.reach;
    context.translate(card.width / 2, card.height / 2);
    context.rotate(-angle * DEGREES);
    if (type === 'dots') {
      const step = PATTERN.dotStep * gap;
      for (let y = -reach, row = 0; y < reach; y += step, row += 1) {
        for (let x = -reach + (row % 2 ? step / 2 : 0); x < reach; x += step) {
          context.beginPath();
          context.arc(x, y, PATTERN.dotRadius * scale, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else if (type === 'stripes') {
      context.lineWidth = PATTERN.stripeWidth * scale;
      for (let y = -reach; y < reach; y += PATTERN.stripeStep * gap) {
        context.beginPath();
        context.moveTo(-reach, y);
        context.lineTo(reach, y);
        context.stroke();
      }
    } else if (type === 'grid') {
      context.lineWidth = Math.max(1, PATTERN.gridWidth * scale);
      for (let p = -reach; p < reach; p += PATTERN.gridStep * gap) {
        context.beginPath();
        context.moveTo(-reach, p);
        context.lineTo(reach, p);
        context.moveTo(p, -reach);
        context.lineTo(p, reach);
        context.stroke();
      }
    } else {
      context.lineWidth = Math.max(1, PATTERN.waveWidth * scale);
      const height = PATTERN.waveHeight * scale;
      const length = PATTERN.waveLength * scale;
      for (let y = -reach; y < reach; y += PATTERN.waveStep * gap) {
        context.beginPath();
        for (let x = -reach; x <= reach; x += PATTERN.waveSegment) {
          const waveY = y + Math.sin((x / length) * Math.PI * 2) * height;
          if (x === -reach) context.moveTo(x, waveY);
          else context.lineTo(x, waveY);
        }
        context.stroke();
      }
    }
  }
  context.restore();
}

function setShadow(context: SKRSContext2D, style: CardShadow) {
  context.shadowColor = rgba(style.color, style.opacity);
  context.shadowBlur = style.blur;
  context.shadowOffsetX = style.x;
  context.shadowOffsetY = style.y;
}

function clearShadow(context: SKRSContext2D) {
  context.shadowColor = 'transparent';
  context.shadowBlur = 0;
  context.shadowOffsetX = 0;
  context.shadowOffsetY = 0;
}

/** Cast a shape's shadow on everything outside it only, as one drawn with the shape would show through a see-through fill. */
function castShadow(context: SKRSContext2D, card: ResolvedCard, addShape: () => void, style: CardShadow) {
  context.save();
  context.beginPath();
  context.rect(0, 0, card.width, card.height);
  addShape();
  context.clip('evenodd');
  setShadow(context, style);
  context.fillStyle = '#000';
  context.beginPath();
  addShape();
  context.fill();
  context.restore();
}

/**
 * Frosted glass: what's drawn so far, blurred, inside the shape. It's laid on a bigger, stretched copy of itself, or the blur would bring
 * in see-through black at the card's edges and darken a panel that reaches them.
 */
function blurBehind(context: SKRSContext2D, card: ResolvedCard, addShape: () => void, blur: number) {
  const { width, height } = card;
  const pad = Math.ceil(blur * 3);
  const source = createCanvas(width, height);
  source.getContext('2d').putImageData(context.getImageData(0, 0, width, height), 0, 0);
  const padded = createCanvas(width + pad * 2, height + pad * 2);
  const paddedContext = padded.getContext('2d');
  paddedContext.drawImage(source, 0, 0, width, height, -pad, -pad, width + pad * 2, height + pad * 2);
  paddedContext.drawImage(source, pad, pad);

  context.save();
  context.beginPath();
  addShape();
  context.clip();
  context.filter = `blur(${blur}px)`;
  context.drawImage(padded, -pad, -pad);
  context.restore();
}

/** The avatar's outline, added to the path that's being drawn. */
const avatarShape = (context: SKRSContext2D, radius: number, x: number, y: number, size: number) =>
  context.roundRect(x, y, size, size, (size / 2) * (radius / 100));

/** The color an avatar that couldn't be loaded is, Discord's blurple. */
const MISSING_AVATAR = '#5865f2';
/** How thick the ring is, in parts of the avatar's size, and at least. */
const RING = { part: 0.035, min: 5, opacity: 95 };

function drawAvatar(context: SKRSContext2D, card: ResolvedCard, image: Image | null, x: number, y: number, size: number) {
  const { radius, ring, ringColor, shadow, shadowStyle } = card.avatar;
  if (shadow) castShadow(context, card, () => avatarShape(context, radius, x, y, size), shadowStyle);

  context.save();
  context.beginPath();
  avatarShape(context, radius, x, y, size);
  context.clip();
  if (image) {
    // Fills the square, cut to fit
    const scale = Math.max(size / image.width, size / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    context.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h);
  } else {
    context.fillStyle = MISSING_AVATAR;
    context.fillRect(x, y, size, size);
  }
  context.restore();

  if (ring) {
    context.save();
    context.beginPath();
    avatarShape(context, radius, x, y, size);
    context.lineWidth = Math.max(RING.min, size * RING.part);
    context.strokeStyle = rgba(ringColor, RING.opacity);
    context.stroke();
    context.restore();
  }
}

/** The text, shortened with an ellipsis until it fits. */
function fit(context: SKRSContext2D, text: string, maxWidth: number) {
  if (context.measureText(text).width <= maxWidth) return text;
  // By characters, so an emoji isn't cut in half
  const characters = [...text];
  const start = (length: number) => characters.slice(0, length).join('');
  let low = 0;
  let high = characters.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (context.measureText(`${start(middle)}…`).width <= maxWidth) low = middle;
    else high = middle - 1;
  }
  return `${start(low).trimEnd()}…`;
}

const lineHeight = (line: CardLine) => line.size * (line.badge ? 1 + (2 * line.badgePaddingY) / 100 : line.lineHeight / 100);
const textHeight = (lines: CardLine[], gap: number) =>
  lines.length === 0 ? 0 : lines.reduce((sum, line) => sum + lineHeight(line), 0) + gap * (lines.length - 1);

/** How small a line that's too long gets, in parts of its size, before it's shortened instead. */
const MIN_LINE_SCALE = 0.55;

/** A line as big as it fits, like a long name beside a big number. */
function shrunk(context: SKRSContext2D, line: CardLine, text: string, maxWidth: number): CardLine {
  const setFont = ({ italic, weight, size, font, spacing }: CardLine) => {
    context.font = `${italic ? 'italic ' : ''}${fontOf(size, font, weight)}`;
    context.letterSpacing = `${spacing}px`;
  };
  setFont(line);
  const width = context.measureText(text).width + (line.badge ? (2 * line.size * line.badgePaddingX) / 100 : 0);
  if (width <= maxWidth) return line;
  const scale = Math.max(MIN_LINE_SCALE, maxWidth / width);
  const smaller = { ...line, size: line.size * scale, spacing: line.spacing * scale };
  setFont(smaller);
  return smaller;
}

/** Fill the text, with its outline under it and maybe a shadow. */
function drawText(context: SKRSContext2D, line: CardLine, text: string, x: number, y: number, shadow: boolean) {
  const isOutlined = line.outlineWidth > 0;
  if (isOutlined) {
    // Half of it is under the fill, so it's drawn twice as wide
    context.lineJoin = 'round';
    context.lineWidth = line.outlineWidth * 2;
    context.strokeStyle = line.outlineColor;
    if (shadow) setShadow(context, line.shadowStyle);
    context.strokeText(text, x, y);
    clearShadow(context);
  }
  context.fillStyle = line.color;
  // An outline already cast the shadow
  if (shadow && !isOutlined) setShadow(context, line.shadowStyle);
  context.fillText(text, x, y);
  clearShadow(context);
}

function drawLines(context: SKRSContext2D, lines: CardLine[], x: number, top: number, maxWidth: number, align: 'left' | 'center', gap: number) {
  context.textBaseline = 'middle';
  let y = top;
  for (const full of lines) {
    const content = full.uppercase ? full.text.toUpperCase() : full.text;
    const line = shrunk(context, full, content, maxWidth);
    // A smaller line keeps the room of its full size, so a long name moves nothing
    const height = lineHeight(line.badge ? line : full);
    context.globalAlpha = line.opacity / 100;

    if (line.badge) {
      const padX = (line.size * line.badgePaddingX) / 100;
      const text = fit(context, content, maxWidth - padX * 2);
      const width = context.measureText(text).width + padX * 2;
      const left = align === 'center' ? x + (maxWidth - width) / 2 : x;
      if (line.shadow) setShadow(context, line.shadowStyle);
      context.fillStyle = rgba(line.badgeColor, line.badgeOpacity);
      context.beginPath();
      context.roundRect(left, y, width, height, (height / 2) * (line.badgeRadius / 100));
      context.fill();
      clearShadow(context);
      context.textAlign = 'left';
      drawText(context, line, text, left + padX, y + height / 2, false);
    } else {
      context.textAlign = align;
      drawText(context, line, fit(context, content, maxWidth), align === 'center' ? x + maxWidth / 2 : x, y + height / 2, line.shadow);
    }
    context.letterSpacing = '0px';
    context.globalAlpha = 1;
    y += lineHeight(full) + gap;
  }
}

/** How small an avatar above or below the text gets at least, and the room a stacked card leaves under it. */
const STACKED_AVATAR = { min: 60, room: 8 };

/**
 * Room around the parts under the lines, most in parts of their own size: between the parts, inside and between chips, between a bar and
 * its label, how high a label's line is, how wide a bar is on a stacked card, and how far a corner picture is from the panel's corner, in
 * parts of the panel's padding.
 */
const PARTS = { gap: 14, chipPadX: 0.75, chipPadY: 0.45, chipGap: 0.5, labelGap: 8, labelLine: 1.3, stackedBar: 0.7, cornerMargin: 0.5 };

/** How much of the panel's width the lines keep at least beside a big number, in parts of it. */
const MIN_COLUMN = 0.3;

const fontOf = (size: number, font: string, weight: number) => `${weight} ${size}px "${cardFont(font).name}", ${FALLBACK_FONTS}`;

const chipHeight = (chips: ResolvedCard['chips']) => chips.size * (1 + 2 * PARTS.chipPadY);
const progressHeight = (progress: ResolvedCard['progress']) => progress.height + (progress.label ? PARTS.labelGap + progress.labelSize * PARTS.labelLine : 0);
const bigNumberHeight = (bigNumber: ResolvedCard['bigNumber']) => bigNumber.size + (bigNumber.label ? bigNumber.labelSize * PARTS.labelLine : 0);

/** What a card shows of its parts: a part that's on but has nothing to show, like a big number whose placeholder is empty, isn't. */
const shown = (card: ResolvedCard) => ({
  chips: card.chips.enabled && card.chips.items.length > 0,
  progress: card.progress.enabled,
  bigNumber: card.bigNumber.enabled && card.bigNumber.value.length > 0,
  corner: card.corner.enabled && card.corner.url !== null,
});

/** How wide the big number is, its own or its label's width, whichever is wider. */
function bigNumberWidth(context: SKRSContext2D, bigNumber: ResolvedCard['bigNumber']) {
  context.font = fontOf(bigNumber.size, bigNumber.font, bigNumber.weight);
  const value = context.measureText(bigNumber.value).width;
  context.font = fontOf(bigNumber.labelSize, bigNumber.font, nearestWeight(bigNumber.font, BIG_LABEL_WEIGHT));
  return Math.max(value, bigNumber.label ? context.measureText(bigNumber.label).width : 0);
}
/** How bold a big number's label is, under the number itself. */
const BIG_LABEL_WEIGHT = 600;

function drawBigNumber(context: SKRSContext2D, bigNumber: ResolvedCard['bigNumber'], x: number, top: number, align: 'left' | 'center' | 'right') {
  context.textBaseline = 'middle';
  context.textAlign = align;
  context.font = fontOf(bigNumber.size, bigNumber.font, bigNumber.weight);
  context.fillStyle = bigNumber.color;
  context.fillText(bigNumber.value, x, top + bigNumber.size / 2);
  if (bigNumber.label) {
    context.font = fontOf(bigNumber.labelSize, bigNumber.font, nearestWeight(bigNumber.font, BIG_LABEL_WEIGHT));
    context.fillStyle = bigNumber.labelColor;
    context.fillText(bigNumber.label, x, top + bigNumber.size + (bigNumber.labelSize * PARTS.labelLine) / 2);
  }
}

/** The chips in a row, as many as fit, at the left or in the middle of the room they have. */
function drawChips(context: SKRSContext2D, chips: ResolvedCard['chips'], x: number, top: number, maxWidth: number, align: 'left' | 'center') {
  context.font = fontOf(chips.size, chips.font, chips.weight);
  context.textBaseline = 'middle';
  context.textAlign = 'left';
  const height = chipHeight(chips);
  const padX = chips.size * PARTS.chipPadX;
  const gap = chips.size * PARTS.chipGap;
  const widths: number[] = [];
  let total = 0;
  for (const item of chips.items) {
    const width = context.measureText(item).width + padX * 2;
    const next = total + (widths.length > 0 ? gap : 0) + width;
    if (next > maxWidth) break;
    widths.push(width);
    total = next;
  }
  let left = align === 'center' ? x + (maxWidth - total) / 2 : x;
  widths.forEach((width, index) => {
    context.fillStyle = rgba(chips.fill, chips.fillOpacity);
    context.beginPath();
    context.roundRect(left, top, width, height, (height / 2) * (chips.radius / 100));
    context.fill();
    context.fillStyle = chips.color;
    context.fillText(chips.items[index]!, left + padX, top + height / 2);
    left += width + gap;
  });
}

/** The bar, filled as far as it is with its two colors, and its label under it. */
function drawProgress(context: SKRSContext2D, progress: ResolvedCard['progress'], x: number, top: number, width: number, align: 'left' | 'center') {
  const { height } = progress;
  const radius = (height / 2) * (progress.radius / 100);
  context.fillStyle = rgba(progress.trackColor, progress.trackOpacity);
  context.beginPath();
  context.roundRect(x, top, width, height, radius);
  context.fill();
  context.save();
  context.beginPath();
  context.roundRect(x, top, width, height, radius);
  context.clip();
  // The colors go across the whole bar, so a fuller one reaches further into the second
  const gradient = context.createLinearGradient(x, 0, x + width, 0);
  gradient.addColorStop(0, progress.color);
  gradient.addColorStop(1, progress.color2);
  context.fillStyle = gradient;
  context.beginPath();
  // At least round at both ends, so one that has only just started is still seen as a bar, like right after a level up
  context.roundRect(x, top, Math.max(height, width * progress.fraction), height, radius);
  context.fill();
  context.restore();
  if (progress.label) {
    context.font = fontOf(progress.labelSize, progress.font, progress.weight);
    context.textBaseline = 'middle';
    context.textAlign = align;
    context.fillStyle = progress.labelColor;
    context.fillText(
      fit(context, progress.label, width),
      align === 'center' ? x + width / 2 : x,
      top + height + PARTS.labelGap + (progress.labelSize * PARTS.labelLine) / 2,
    );
  }
}

/** The small picture in a corner of the panel. */
function drawCorner(
  context: SKRSContext2D,
  corner: ResolvedCard['corner'],
  image: Image,
  panel: { x: number; y: number; w: number; h: number },
  padding: number,
) {
  const margin = padding * PARTS.cornerMargin;
  const isRight = corner.position === 'topRight' || corner.position === 'bottomRight';
  const isBottom = corner.position === 'bottomLeft' || corner.position === 'bottomRight';
  const x = isRight ? panel.x + panel.w - margin - corner.size : panel.x + margin;
  const y = isBottom ? panel.y + panel.h - margin - corner.size : panel.y + margin;
  context.save();
  context.globalAlpha = corner.opacity / 100;
  context.beginPath();
  avatarShape(context, corner.radius, x, y, corner.size);
  context.clip();
  const scale = Math.max(corner.size / image.width, corner.size / image.height);
  context.drawImage(
    image,
    x + (corner.size - image.width * scale) / 2,
    y + (corner.size - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  context.restore();
}

/**
 * The lines with the chips and the bar under them, and on a stacked card the big number between them, which is one column that's laid
 * out as a whole. Its height first, then drawing it.
 */
function column(context: SKRSContext2D, card: ResolvedCard, withBigNumber: boolean) {
  const parts = shown(card);
  const heights = [
    textHeight(card.lines, card.spacing.lineGap),
    withBigNumber && parts.bigNumber ? bigNumberHeight(card.bigNumber) : 0,
    parts.chips ? chipHeight(card.chips) : 0,
    parts.progress ? progressHeight(card.progress) : 0,
  ];
  const used = heights.filter((height) => height > 0);
  const height = used.reduce((sum, each) => sum + each, 0) + PARTS.gap * Math.max(0, used.length - 1);

  const draw = (x: number, top: number, width: number, align: 'left' | 'center') => {
    let y = top;
    const next = (partHeight: number) => {
      if (partHeight > 0) y += partHeight + PARTS.gap;
    };
    drawLines(context, card.lines, x, y, width, align, card.spacing.lineGap);
    next(heights[0]!);
    if (withBigNumber && parts.bigNumber) {
      drawBigNumber(context, card.bigNumber, align === 'center' ? x + width / 2 : x, y, align);
      next(heights[1]!);
    }
    if (parts.chips) {
      drawChips(context, card.chips, x, y, width, align);
      next(heights[2]!);
    }
    if (parts.progress) {
      const barWidth = align === 'center' ? width * PARTS.stackedBar : width;
      drawProgress(context, card.progress, align === 'center' ? x + (width - barWidth) / 2 : x, y, barWidth, align);
    }
  };
  return { height, draw };
}

/** PNG for messages; WebP for the dashboard's preview, as it's made and sent many times faster while a card is designed. */
export type CardFormat = 'png' | 'webp';
/** WebP's quality, where the preview looks the same as the PNG. */
const WEBP_QUALITY = 90;

/** Draw a card. A picture that can't be loaded, like a link that's gone, is left out and said in `problems`. */
export async function renderCard(card: ResolvedCard, problems: CardProblem[] = [], format: CardFormat = 'png'): Promise<Buffer> {
  loadFonts();
  const parts = shown(card);
  const [background, avatar, corner] = await Promise.all([
    load(card.background.imageUrl, 'background', problems),
    card.avatar.enabled ? load(card.avatar.url, 'avatar', problems) : null,
    parts.corner ? load(card.corner.url, 'corner', problems) : null,
  ]);

  const { width, height } = card;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  drawBackground(context, card, background);
  drawDecor(context, card);

  const { inset, padding, avatarGap } = card.spacing;
  const panel = { x: inset, y: inset, w: width - inset * 2, h: height - inset * 2 };
  if (card.panel.enabled) {
    const addPanel = () => context.roundRect(panel.x, panel.y, panel.w, panel.h, card.panel.radius);
    // Before the shadow, so the blur only sees the background and the pattern
    if (card.panel.blur > 0) blurBehind(context, card, addPanel, card.panel.blur);
    if (card.panel.shadow) castShadow(context, card, addPanel, card.panel.shadowStyle);
    context.beginPath();
    addPanel();
    context.fillStyle = rgba(card.panel.color, card.panel.opacity);
    context.fill();

    if (card.panel.border) {
      const { borderWidth: w, borderStyle } = card.panel;
      context.save();
      context.beginPath();
      context.roundRect(panel.x + w / 2, panel.y + w / 2, panel.w - w, panel.h - w, Math.max(0, card.panel.radius - w / 2));
      context.lineWidth = w;
      context.strokeStyle = rgba(card.panel.borderColor, card.panel.borderOpacity);
      if (borderStyle === 'dashed') context.setLineDash([w * 3, w * 2]);
      else if (borderStyle === 'dotted') {
        context.lineCap = 'round';
        context.setLineDash([0, w * 2]);
      }
      context.stroke();
      context.restore();
    }
  }

  const innerLeft = panel.x + padding;
  const innerWidth = panel.w - padding * 2;
  const isStacked = card.layout === 'stack' || card.layout === 'stack-reverse';
  // The big number is beside the column on a card in a row, and in it on a stacked one, where it gets smaller if the column wouldn't fit
  let content = column(context, card, isStacked);
  const room = panel.h - padding * 2 - (isStacked && card.avatar.enabled ? STACKED_AVATAR.min + avatarGap : 0);
  if (isStacked && parts.bigNumber && content.height > room) {
    const { bigNumber } = card;
    const scale = Math.max(CARD_RANGES.bigNumberSize[0] / bigNumber.size, 1 - (content.height - room) / bigNumberHeight(bigNumber));
    card = {
      ...card,
      bigNumber: { ...bigNumber, size: bigNumber.size * scale, labelSize: Math.max(CARD_RANGES.textSize[0], bigNumber.labelSize * scale) },
    };
    content = column(context, card, isStacked);
  }
  // A stacked card needs the height for the avatar and the text, so it leaves less room above and below
  const maxAvatar = panel.h - (isStacked ? padding + STACKED_AVATAR.room : padding * 2);

  if (!isStacked) {
    const size = card.avatar.enabled ? Math.min(card.avatar.size, maxAvatar) : 0;
    const centerY = panel.y + panel.h / 2;
    const isReversed = card.layout === 'row-reverse';
    let textX = innerLeft;
    let textRight = panel.x + panel.w - padding;
    if (size > 0 && isReversed) {
      const avatarX = panel.x + panel.w - padding - size;
      drawAvatar(context, card, avatar, avatarX, centerY - size / 2, size);
      textRight = avatarX - avatarGap;
    } else if (size > 0) {
      drawAvatar(context, card, avatar, innerLeft, centerY - size / 2, size);
      textX = innerLeft + size + avatarGap;
    }
    // On the other side from the avatar, unless that leaves too little room for the lines, like on a square card, where it goes under them
    const numberWidth = parts.bigNumber ? bigNumberWidth(context, card.bigNumber) : 0;
    const isBeside = parts.bigNumber && textRight - textX - numberWidth - avatarGap >= innerWidth * MIN_COLUMN;
    if (parts.bigNumber && !isBeside) content = column(context, card, true);
    if (isBeside) {
      const width = numberWidth;
      const top = centerY - bigNumberHeight(card.bigNumber) / 2;
      if (isReversed) {
        drawBigNumber(context, card.bigNumber, textX + width / 2, top, 'center');
        textX += width + avatarGap;
      } else {
        drawBigNumber(context, card.bigNumber, textRight - width / 2, top, 'center');
        textRight -= width + avatarGap;
      }
    }
    content.draw(textX, centerY - content.height / 2, textRight - textX, 'left');
  } else {
    const gap = card.avatar.enabled && content.height > 0 ? avatarGap : 0;
    const size = card.avatar.enabled ? Math.max(STACKED_AVATAR.min, Math.min(card.avatar.size, maxAvatar - content.height - gap)) : 0;
    const top = panel.y + (panel.h - (size + gap + content.height)) / 2;
    const isAvatarFirst = card.layout === 'stack';
    if (size > 0) drawAvatar(context, card, avatar, panel.x + (panel.w - size) / 2, isAvatarFirst ? top : top + content.height + gap, size);
    content.draw(innerLeft, isAvatarFirst ? top + size + gap : top, innerWidth, 'center');
  }
  if (corner) drawCorner(context, card.corner, corner, panel, padding);
  return format === 'webp' ? canvas.encode('webp', WEBP_QUALITY) : canvas.encode('png');
}
