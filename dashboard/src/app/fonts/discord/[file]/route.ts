import { readFile } from 'node:fs/promises';

import { discordFontPath } from '@/lib/discord-fonts';

/** A font never changes for its name, so browsers keep it a year. */
const CACHE = 'public, max-age=31536000, immutable';

/** Discord's font for the messages on the site, if its files are there. */
export async function GET(_request: Request, { params }: RouteContext<'/fonts/discord/[file]'>) {
  const path = discordFontPath((await params).file);
  if (!path) return new Response(null, { status: 404 });
  return new Response(await readFile(path), { headers: { 'content-type': 'font/woff2', 'cache-control': CACHE } });
}
