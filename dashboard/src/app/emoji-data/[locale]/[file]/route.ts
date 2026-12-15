import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** The website's languages, which the emoji picker names emoji in. */
const LOCALES = ['en', 'de'];
/**
 * What the emoji pickers load of a language, by the file's path in the package: the emoji, the names of their groups, and the short
 * names typed after a colon, which Discord has like Slack's, in English only.
 */
const FILES: Record<string, string> = { 'data.json': 'data.json', 'messages.json': 'messages.json', 'shortcodes.json': 'shortcodes/iamcal.json' };
/** The files only change with the package, which changes the site's build, so browsers keep them a day. */
const CACHE = 'public, max-age=86400';

/** Emojibase's list of emoji, from the site itself rather than a CDN, for the emoji picker of the message editor. */
export async function GET(_request: Request, { params }: RouteContext<'/emoji-data/[locale]/[file]'>) {
  const { locale, file } = await params;
  const path = Object.hasOwn(FILES, file) ? FILES[file] : undefined;
  if (!LOCALES.includes(locale) || !path) return new Response(null, { status: 404 });
  try {
    const json = await readFile(join(process.cwd(), 'node_modules', 'emojibase-data', locale, path));
    return new Response(json, { headers: { 'content-type': 'application/json', 'cache-control': CACHE } });
  } catch {
    // Like the short names, which only English has
    return new Response(null, { status: 404 });
  }
}
