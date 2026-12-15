import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** The website's languages, which the emoji picker names emoji in. */
const LOCALES = ['en', 'de'];
/** What the emoji picker loads of a language: the emoji, and the names of their groups. */
const FILES = ['data.json', 'messages.json'];
/** The files only change with the package, which changes the site's build, so browsers keep them a day. */
const CACHE = 'public, max-age=86400';

/** Emojibase's list of emoji, from the site itself rather than a CDN, for the emoji picker of the message editor. */
export async function GET(_request: Request, { params }: RouteContext<'/emoji-data/[locale]/[file]'>) {
  const { locale, file } = await params;
  if (!LOCALES.includes(locale) || !FILES.includes(file)) return new Response(null, { status: 404 });
  const json = await readFile(join(process.cwd(), 'node_modules', 'emojibase-data', locale, file));
  return new Response(json, { headers: { 'content-type': 'application/json', 'cache-control': CACHE } });
}
