import { isLocale } from '@/i18n/locales';
import { BotError } from '@/lib/bot';
import { lifetimeOf } from '@/lib/share-link';
import { pictureOf } from '@/share';
import { render } from '@/share/render';

const EXTENSION = '.png';
/** What a page's picture can depend on. Anything else in the address is left out, so it can't have the same one drawn again. */
const ASKED = ['board', 'period', 'page'];

/** The last pictures, as a link shared in a busy place is asked for many times at once, and drawing takes a while. */
const MAX_KEPT = 100;
const kept = new Map<string, { until: number; picture: Promise<Buffer | null> }>();

function keep(key: string, lifetime: number, draw: () => Promise<Buffer | null>) {
  const found = kept.get(key);
  if (found && found.until > Date.now()) return found.picture;
  const picture = draw();
  kept.delete(key);
  kept.set(key, { until: Date.now() + lifetime * 1000, picture });
  if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value!);
  // Only pictures are kept, so one that failed is tried again
  picture.then((drawn) => drawn ?? kept.delete(key)).catch(() => kept.delete(key));
  return picture;
}

/** The picture a page's link shows when it's shared, with what the page shows right now. Its address is made by lib/share-link.ts. */
export async function GET(request: Request, { params }: RouteContext<'/og/[locale]/[...page]'>) {
  const { locale, page: segments } = await params;
  const file = segments.join('/');
  if (!isLocale(locale) || !file.endsWith(EXTENSION)) return new Response(null, { status: 404 });
  const page = file.slice(0, -EXTENSION.length);
  const { searchParams } = new URL(request.url);
  const query = (name: string) => searchParams.get(name);
  const lifetime = lifetimeOf(page);

  try {
    const picture = await keep(JSON.stringify([locale, page, ...ASKED.map(query)]), lifetime, async () => {
      const drawing = await pictureOf(locale, page, query);
      return drawing && render(drawing);
    });
    if (!picture) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(picture), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': `public, max-age=${lifetime}`,
        // Leaderboards have people's names, which aren't for search engines
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch (error) {
    if (!(error instanceof BotError)) throw error;
    // There's no such leaderboard, or the bot is restarting
    return new Response(null, { status: error.code === 'unavailable' || error.code === 'failed' ? 503 : 404 });
  }
}
