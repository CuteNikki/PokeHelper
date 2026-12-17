import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { createCanvas } from '@napi-rs/canvas';

import { BODY, mascot } from './draw';
import { avatar, AVATAR_SIZE } from './scenes';
import { THEMES, type ThemeName } from './themes';
import type { Theme } from './themes/types';

/**
 * The website's icons, from the avatar in its standard theme: `bun run art/site.ts`. Round like the avatar on Discord, for
 * browser tabs and the app manifest, and square for Apple's home screen, which rounds its corners itself. Written into
 * the dashboard's app folder, where Next serves them. The header's logo in every theme, public/seasons/<theme>.png, as the site wears the
 * bot's theme too. Also the mascot on its own in every theme, public/mascots/<theme>.png, for the pictures shared links show.
 */

const APP = join(import.meta.dir, '..', 'dashboard', 'src', 'app');
/** The part of sharp used here. It's the dashboard's, which the bot doesn't need otherwise: it shrinks far better than the canvas does. */
interface Sharp {
  resize: (width: number, height: number, options: { kernel: 'lanczos3' }) => Sharp;
  png: (options: { compressionLevel: number }) => Sharp;
  toBuffer: () => Promise<Buffer>;
}
const sharp = ((await import(join(import.meta.dir, '..', 'dashboard', 'node_modules', 'sharp'))) as { default: (input: Buffer) => Sharp }).default;

/** The sizes in favicon.ico: browser tabs, at 1x, 2x and 3x. */
const FAVICON_SIZES = [16, 32, 48];
/** Apple's home screen icon. */
const APPLE_SIZE = 180;
/** The logo in the site's header, in the theme the bot wears: 32 pixels, at up to 3x. */
const LOGO_SIZE = 96;
/** The mascot on its own: how many pixels one of its own units is, and how many of those are around it, with room for its ears and any hat. */
const MASCOT_SCALE = 2;
const MASCOT_W = 300;
const MASCOT_ABOVE = 310;
/** Where its body ends below. */
const MASCOT_BELOW = 80;

function face(round: boolean, theme: Theme = THEMES.standard) {
  const canvas = createCanvas(AVATAR_SIZE, AVATAR_SIZE);
  const ctx = canvas.getContext('2d');
  if (round) {
    ctx.beginPath();
    ctx.arc(AVATAR_SIZE / 2, AVATAR_SIZE / 2, AVATAR_SIZE / 2, 0, Math.PI * 2);
    ctx.clip();
  }
  avatar(ctx, theme, AVATAR_SIZE, 0);
  return canvas.toBuffer('image/png');
}

const shrink = (png: Buffer, size: number) => sharp(png).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();

/** An .ico of PNGs, which every browser reads: a header, an entry for each size, then the pictures. */
function ico(pictures: { size: number; png: Buffer }[]) {
  const HEADER = 6;
  const ENTRY = 16;
  const header = Buffer.alloc(HEADER + ENTRY * pictures.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length;
  pictures.forEach(({ size, png }, index) => {
    const at = HEADER + ENTRY * index;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...pictures.map(({ png }) => png)]);
}

/** The mascot with what it wears in a theme and nothing around it, cut off straight at the bottom to stand behind something. */
function alone(theme: Theme) {
  const canvas = createCanvas(MASCOT_W * MASCOT_SCALE, (MASCOT_ABOVE + MASCOT_BELOW) * MASCOT_SCALE);
  const ctx = canvas.getContext('2d');
  mascot(ctx, canvas.width / 2, MASCOT_ABOVE * MASCOT_SCALE, MASCOT_SCALE, 0, 0, theme.ear, theme.body ?? BODY, theme.hat);
  return canvas.toBuffer('image/png');
}

const round = face(true);
const pictures = await Promise.all(FAVICON_SIZES.map(async (size) => ({ size, png: await shrink(round, size) })));
await writeFile(join(APP, 'favicon.ico'), ico(pictures));
await writeFile(join(APP, 'icon.png'), await shrink(round, AVATAR_SIZE));
await writeFile(join(APP, 'apple-icon.png'), await shrink(face(false), APPLE_SIZE));
const PUBLIC = join(APP, '..', '..', 'public');
const SEASONS = join(PUBLIC, 'seasons');
const MASCOTS = join(PUBLIC, 'mascots');
await mkdir(SEASONS, { recursive: true });
await mkdir(MASCOTS, { recursive: true });
for (const name of Object.keys(THEMES) as ThemeName[]) {
  await writeFile(join(SEASONS, `${name}.png`), await shrink(face(true, THEMES[name]), LOGO_SIZE));
  await writeFile(join(MASCOTS, `${name}.png`), await sharp(alone(THEMES[name])).png({ compressionLevel: 9 }).toBuffer());
}
console.log('Wrote favicon.ico, icon.png, apple-icon.png, and the logo and the mascot in every theme');
