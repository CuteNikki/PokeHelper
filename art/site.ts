import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { createCanvas } from '@napi-rs/canvas';

import { avatar, AVATAR_SIZE, BANNER_H, BANNER_W, banner } from './scenes';
import { THEMES } from './themes';

/**
 * The website's icons, from the avatar in its standard theme: `bun run art/site.ts`. Round like the avatar on Discord, for
 * browser tabs and the app manifest, and square for Apple's home screen, which rounds its corners itself. Written into
 * the dashboard's app folder, where Next serves them. Also the picture a shared link shows, public/card.png, which the site's metadata names: the banner, with more sky.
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
/** The picture a shared link shows, at the size Discord, social sites and chat apps expect. */
const CARD_W = 1200;
const CARD_H = 630;

function face(round: boolean) {
  const canvas = createCanvas(AVATAR_SIZE, AVATAR_SIZE);
  const ctx = canvas.getContext('2d');
  if (round) {
    ctx.beginPath();
    ctx.arc(AVATAR_SIZE / 2, AVATAR_SIZE / 2, AVATAR_SIZE / 2, 0, Math.PI * 2);
    ctx.clip();
  }
  avatar(ctx, THEMES.standard, AVATAR_SIZE, 0);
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

/** The banner across the card's width, at its bottom, with its sky drawn on above it: wider than the card, it can't be cut. */
function card() {
  const canvas = createCanvas(CARD_W, CARD_H);
  const ctx = canvas.getContext('2d');
  const full = createCanvas(BANNER_W, BANNER_H);
  banner(full.getContext('2d'), THEMES.standard, 0);
  const height = (BANNER_H * CARD_W) / BANNER_W;
  // The banner's top row, stretched upwards: the same sky, without clouds cut in half
  ctx.drawImage(full, 0, 0, BANNER_W, 1, 0, 0, CARD_W, CARD_H - height + 1);
  ctx.drawImage(full, 0, CARD_H - height, CARD_W, height);
  return canvas.toBuffer('image/png');
}

const round = face(true);
const pictures = await Promise.all(FAVICON_SIZES.map(async (size) => ({ size, png: await shrink(round, size) })));
await writeFile(join(APP, 'favicon.ico'), ico(pictures));
await writeFile(join(APP, 'icon.png'), await shrink(round, AVATAR_SIZE));
await writeFile(join(APP, 'apple-icon.png'), await shrink(face(false), APPLE_SIZE));
await writeFile(join(APP, '..', '..', 'public', 'card.png'), await sharp(card()).png({ compressionLevel: 9 }).toBuffer());
console.log('Wrote favicon.ico, icon.png, apple-icon.png and card.png');
