import 'server-only';

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import geistRanges from '@fontsource/geist/unicode.json';
import nunitoRanges from '@fontsource/nunito/unicode.json';
import satori, { type Font } from 'satori';
import sharp from 'sharp';

import { twemojiUrl } from '@/lib/discord/markdown';
import { PICTURE_SIZE } from '@/lib/metadata';

/**
 * Draws the pictures shared links show. With Satori itself rather than Next's ImageResponse, which is made of it: for letters and
 * emojis its fonts don't have, that one asks Google and a CDN, and so tells them the names of members.
 */

/** What the fonts come split into, with the most used first. */
const ALPHABETS = ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext', 'vietnamese'] as const;
const FONTS = [
  { name: 'nunito', weight: 900 },
  { name: 'nunito', weight: 800 },
  { name: 'geist', weight: 500 },
] as const;
const familyOf = (name: 'nunito' | 'geist') => ALPHABETS.map((alphabet) => `${name}-${alphabet}`).join(', ');
/** For titles and names, at weight 900 or 800. */
export const HEADING = familyOf('nunito');
/** For everything else, at weight 500. */
export const BODY = familyOf('geist');

const fromModules = (...path: string[]) => readFile(join(process.cwd(), 'node_modules', ...path));
const asDataUri = (type: string, data: Buffer) => `data:${type};base64,${data.toString('base64')}`;

let fonts: Promise<Font[]> | null = null;
/** Read once, the first time something is drawn. */
const loadFonts = () =>
  (fonts ??= Promise.all(
    FONTS.flatMap(({ name, weight }) =>
      ALPHABETS.map(async (alphabet) => ({
        name: `${name}-${alphabet}`,
        weight,
        style: 'normal' as const,
        data: await fromModules('@fontsource', name, 'files', `${name}-${alphabet}-${weight}-normal.woff`),
      })),
    ),
  ).catch((error) => {
    fonts = null;
    throw error;
  }));

/** A font's characters, from a list like `U+0301,U+0400-045F`. */
const rangesOf = (written: Record<string, string>) =>
  ALPHABETS.flatMap((alphabet) => written[alphabet].split(',')).map((range) => {
    const [from, to = from] = range.replace('U+', '').split('-');
    return [parseInt(from, 16), parseInt(to, 16)];
  });
// Names can be in either font, so only what both have counts
const RANGES = [rangesOf(nunitoRanges), rangesOf(geistRanges)];
const isInFonts = (character: string) =>
  RANGES.every((ranges) => ranges.some(([from, to]) => character.codePointAt(0)! >= from && character.codePointAt(0)! <= to));

const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[#*0-9]️?⃣)/u;
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

/**
 * A name someone chose, with only what can be drawn: letters made to look special, like 𝓜𝓲𝓻𝓪, as plain ones, and without the characters
 * the fonts don't have, which would be empty boxes.
 */
export function drawable(name: string) {
  const kept = [...segmenter.segment(name.normalize('NFKC'))].map(({ segment }) => (EMOJI.test(segment) || [...segment].every(isInFonts) ? segment : ''));
  return kept.join('').replace(/\s+/g, ' ').trim() || '...';
}

/** One of the site's own PNGs, from the folder public. */
export const ownPicture = async (path: string) => asDataUri('image/png', await readFile(join(process.cwd(), 'public', path)));

const PICTURE_TIMEOUT = 3000;
/** Someone's picture or a server's icon from Discord, or null when it can't be had. The drawing only takes PNGs. */
export async function discordPicture(url: string, size: number): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(PICTURE_TIMEOUT) });
    if (!response.ok) return null;
    return asDataUri(
      'image/png',
      await sharp(await response.arrayBuffer())
        .resize(size, size, { fit: 'cover' })
        .png()
        .toBuffer(),
    );
  } catch {
    return null;
  }
}

/** An emoji as Discord shows it, from the site's own copy. Nothing for one it doesn't have. */
async function emojiPicture(emoji: string) {
  const file = twemojiUrl(emoji).split('/').at(-1)!;
  return fromModules('@twemoji', 'svg', file).then(
    (svg) => asDataUri('image/svg+xml', svg),
    () => [],
  );
}

export async function render(picture: React.ReactNode): Promise<Buffer> {
  const svg = await satori(picture, {
    ...PICTURE_SIZE,
    fonts: await loadFonts(),
    loadAdditionalAsset: async (code, segment) => (code === 'emoji' ? emojiPicture(segment) : []),
  });
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
