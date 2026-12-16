import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Twemoji's file names: the emoji's code points in hex, joined by dashes. Nothing else is read. */
const FILE = /^[0-9a-f]{2,6}(?:-[0-9a-f]{2,6})*\.svg$/;
/** The variation selector in a file name, which shows an emoji as a picture rather than as text. */
const VARIATION_SELECTOR = /-fe0f(?=-|\.svg$)/g;
/** A picture never changes for its name, so browsers keep it a year. */
const CACHE = 'public, max-age=31536000, immutable';

/** The pictures Discord shows emojis as, from the site itself rather than a CDN, for the message editor. */
export async function GET(_request: Request, { params }: RouteContext<'/emoji/[file]'>) {
  const { file } = await params;
  if (!FILE.test(file)) return new Response(null, { status: 404 });
  // A few joined emoji, like 👁️‍🗨️, are named without their variation selectors, unlike the others with a zero width joiner
  for (const name of new Set([file, file.replaceAll(VARIATION_SELECTOR, '')])) {
    try {
      const svg = await readFile(join(process.cwd(), 'node_modules', '@twemoji', 'svg', name));
      return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': CACHE } });
    } catch {
      // Tried without them next, if that's another name
    }
  }
  return new Response(null, { status: 404 });
}
