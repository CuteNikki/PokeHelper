import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Twemoji's file names: the emoji's code points in hex, joined by dashes. Nothing else is read. */
const FILE = /^[0-9a-f]{2,6}(?:-[0-9a-f]{2,6})*\.svg$/;
/** A picture never changes for its name, so browsers keep it a year. */
const CACHE = 'public, max-age=31536000, immutable';

/** The pictures Discord shows emojis as, from the site itself rather than a CDN, for the message editor. */
export async function GET(_request: Request, { params }: RouteContext<'/emoji/[file]'>) {
  const { file } = await params;
  if (!FILE.test(file)) return new Response(null, { status: 404 });
  try {
    const svg = await readFile(join(process.cwd(), 'node_modules', '@twemoji', 'svg', file));
    return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': CACHE } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
