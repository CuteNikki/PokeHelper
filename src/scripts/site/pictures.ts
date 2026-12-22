import { join } from 'node:path';

/** Profile pictures come in 1024 pixels and are shown in 40, or some more on big screens, with up to 3 pixels to each. */
const AVATAR_PIXELS = 256;

/** The part of the dashboard's sharp used here, which the bot doesn't need otherwise. */
interface Sharp {
  resize: (options: { width: number; height: number; fit: 'inside'; withoutEnlargement: boolean }) => Sharp;
  webp: (options: { lossless: boolean; effort: number }) => Sharp;
  toBuffer: () => Promise<Buffer>;
}

/** A PNG as WebP, which looks the same in about half the size. */
export async function toWebp(png: Buffer, { isAvatar }: { isAvatar: boolean }): Promise<Buffer> {
  const { default: sharp } = (await import(join(process.cwd(), 'dashboard', 'node_modules', 'sharp'))) as { default: (data: Buffer) => Sharp };
  const picture = sharp(png);
  if (isAvatar) picture.resize({ width: AVATAR_PIXELS, height: AVATAR_PIXELS, fit: 'inside', withoutEnlargement: true });
  return picture.webp({ lossless: true, effort: 6 }).toBuffer();
}
