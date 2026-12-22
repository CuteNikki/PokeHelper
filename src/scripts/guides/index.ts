/**
 * The video guides on the website's docs, recorded in the real dashboard: `bun run guides [guide...] [--language en|de] [--theme
 * light|dark] [--no-build]`. Each guide in guides.ts is played on the made-up server of world.ts, in every language and theme, and
 * written to dashboard/public/guides/<language>/<guide>-<theme>.mp4 with a still of its end as .webp, which the docs show.
 *
 * The dashboard is built and started on its own port, logging in without Discord (discord-mock.ts), and asks a copy of the bot's API
 * that answers from the previews' Discord without Discord (server.ts) and their throwaway database (../preview/database.ts), which
 * keeps running until `bun run preview --stop`. Needs Docker, ffmpeg and Chrome.
 */
import { $, type Subprocess } from 'bun';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { chromium, type Browser } from 'playwright-core';

import { prepareDatabase, startDatabase } from '../preview/database';
import { AVATAR_HASH, IDS, USERS } from '../preview/discord';
import { Director, STAGE, stagePage } from './director';
import { GUIDES, type Guide } from './guides';
import { GUIDE_LANGUAGES, GUIDE_PICTURES, guideServer, type GuideLanguage } from './world';

const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

const args = process.argv.slice(2);
const valueOf = (name: string) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? undefined : args[index + 1];
};
const flagValues = new Set(['language', 'theme'].map(valueOf));
const wanted = args.filter((arg) => !arg.startsWith('--') && !flagValues.has(arg));
const guides = wanted.length ? GUIDES.filter((guide) => wanted.includes(guide.name)) : GUIDES;
if (wanted.length && guides.length !== wanted.length)
  throw new Error(`There are no guides ${wanted.filter((name) => !GUIDES.some((guide) => guide.name === name)).join(', ')}`);
const languages = valueOf('language') ? [valueOf('language') as GuideLanguage] : GUIDE_LANGUAGES;
const themes = valueOf('theme') ? [valueOf('theme') as Theme] : THEMES;

const ROOT = join(import.meta.dir, '..', '..', '..');
const DASHBOARD = join(ROOT, 'dashboard');
const OUT = join(DASHBOARD, 'public', 'guides');
const API_PORT = 8083;
const DASHBOARD_PORT = 3102;
const DASHBOARD_URL = `http://localhost:${DASHBOARD_PORT}`;
const SECRET = crypto.randomUUID();
/** How sharp the video is: the page is drawn at this many device pixels per CSS pixel. */
const SCALE = 1.25;
/** Frames a second in the video, and how long its start and end fade, in seconds, so it loops without a jump. */
const FPS = 30;
const FADE = 0.4;
/** How many seconds are between the pictures a player can jump to directly, so the timeline follows quickly. */
const KEYFRAME_EVERY = 2;
/** From the frames' colors to the ones every player expects of a video. Most take others for these, which makes dark colors almost black.
 * Rounded exactly, or white gets a tint. */
const COLORS =
  'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709';
/** How long the end stays before the video ends, in milliseconds. */
const HOLD = 1800;
const ALEX = USERS[0]!;
const WORK = mkdtempSync(join(tmpdir(), 'guides-'));
/** Where server.ts writes the pictures Discord would have, by their path on its CDN. */
const PICTURES = join(WORK, 'pictures.json');

if (!args.includes('--no-build')) await $`bun run build`.cwd(DASHBOARD);
await startDatabase();
const databaseUrl = await prepareDatabase('guides', ROOT);
const font = readFileSync(join(ROOT, 'art', 'fonts', 'Nunito-Black.ttf')).toString('base64');

/** Start something and wait until its output says it's ready. */
async function start(command: string[], env: Record<string, string>, cwd: string, readyWhen: RegExp): Promise<Subprocess> {
  const child = Bun.spawn(command, { cwd, env: { ...process.env, ...env }, stdout: 'pipe', stderr: 'inherit' });
  const reader = child.stdout.getReader();
  let output = '';
  while (!readyWhen.test(output)) {
    const { value, done } = await reader.read();
    if (done) throw new Error(`${command.join(' ')} stopped before it was ready:\n${output}`);
    output += new TextDecoder().decode(value);
  }
  // Keep reading, so it never waits on a full pipe
  void (async () => {
    while (!(await reader.read()).done);
  })();
  return child;
}

/** Empty the database, so each recording starts from the same server, with only what its guide adds. */
async function resetDatabase(guide: Guide) {
  const sql = (query: string) => $`docker exec pokehelper-preview-db psql -U postgres guides -tAc ${query}`.quiet();
  const tables = (
    await sql(`SELECT string_agg('"' || tablename || '"', ', ') FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`)
  ).stdout
    .toString()
    .trim();
  if (tables) await sql(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
  await sql(`INSERT INTO "Guild" ("guildId", "updatedAt") VALUES ('${IDS.guild}', now())`);
  for (const query of guide.seed ?? []) await sql(query);
}

/**
 * Blurs the page itself behind an open dialog, instead of what's seen through the dialog's backdrop: zoomed in, Chrome only draws part of
 * that and mirrors it into the rest. The sidebar and the page each by themselves, as the sidebar would lose its fixed place in one that is.
 */
const BLUR_BEHIND_DIALOGS = `{
  const style = new CSSStyleSheet();
  style.replaceSync(\`
    [data-slot$='-overlay'] { backdrop-filter: none !important; }
    [data-slot='sidebar-container'], [data-slot='sidebar-inset'] { transition: filter 100ms; }
    body:has([data-slot$='-overlay'][data-state='open']) :is([data-slot='sidebar-container'], [data-slot='sidebar-inset']) { filter: blur(4px); }
  \`);
  document.adoptedStyleSheets.push(style);
}`;

async function record(browser: Browser, guide: Guide, language: GuideLanguage, theme: Theme) {
  const context = await browser.newContext({
    viewport: { width: STAGE.width, height: STAGE.height + STAGE.caption },
    deviceScaleFactor: SCALE,
    colorScheme: theme,
    locale: language === 'de' ? 'de-DE' : 'en-US',
    timezoneId: 'Europe/Berlin',
  });
  // Spelling isn't checked, as its red lines would only distract from what's shown
  await context.addInitScript("document.addEventListener('DOMContentLoaded', () => (document.documentElement.spellcheck = false))");
  await context.addCookies([{ name: 'NEXT_LOCALE', value: language, url: DASHBOARD_URL }]);
  await context.addInitScript((theme) => localStorage.setItem('theme', theme), theme);
  await context.addInitScript(BLUR_BEHIND_DIALOGS);
  // The dashboard doesn't let itself be shown in a frame, which the recording needs, its own page around it
  await context.route(`${DASHBOARD_URL}/**`, async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch({ maxRedirects: 0 });
    const headers = { ...response.headers() };
    delete headers['content-security-policy'];
    return route.fulfill({ response, headers });
  });
  // The bot's emojis and the server's icon and banner, drawn by server.ts under made-up IDs, which Discord doesn't know
  const pictures = JSON.parse(readFileSync(PICTURES, 'utf8')) as Record<string, string>;
  await context.route('https://cdn.discordapp.com/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice(1).replace(/\.\w+$/, '');
    const picture = pictures[path];
    return picture ? route.fulfill({ contentType: 'image/png', body: Buffer.from(picture, 'base64') }) : route.continue();
  });
  const page = await context.newPage();

  // Logged in as Alex, the server's owner, through the dashboard's own login with discord-mock.ts answering for Discord
  const login = await context.request.get(`${DASHBOARD_URL}/api/auth/login?returnTo=/dashboard`, { maxRedirects: 0 });
  const state = new URL(login.headers().location!).searchParams.get('state');
  await page.goto(`${DASHBOARD_URL}/api/auth/callback?code=guide&state=${state}`);

  const src = `${DASHBOARD_URL}/dashboard${guide.path.startsWith('/me') ? '' : `/${IDS.guild}`}${guide.path}`;
  await page.route(`${DASHBOARD_URL}/__guide`, (route) => route.fulfill({ contentType: 'text/html', body: stagePage(src, theme === 'dark', font) }));
  await page.goto(`${DASHBOARD_URL}/__guide`);
  const director = new Director(page, language);
  // There are two for a moment while the page takes its skeleton's place
  await director.frame.locator('main').first().waitFor();
  await page.frames()[1]?.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  const folder = mkdtempSync(join(tmpdir(), 'guide-'));
  const frames: { file: string; time: number }[] = [];
  const cdp = await context.newCDPSession(page);
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = join(folder, `${String(frames.length).padStart(5, '0')}.jpg`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, time: metadata.timestamp ?? Date.now() / 1000 });
    // A last frame can come as the recording closes, which then has nobody left to thank
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92 });
  await guide.play(director).catch(async (error: unknown) => {
    // How it looked when it went wrong, next to the videos, as the error alone rarely says why
    const picture = join(OUT, `${language}-${guide.name}-${theme}-failed.png`);
    await page.screenshot({ path: picture });
    await context.close();
    throw new Error(`${language}/${guide.name}-${theme} failed, see ${picture}`, { cause: error });
  });
  await page.waitForTimeout(HOLD);
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await context.close();

  // Each frame shown until the next one came, as the screencast only sends one when something changed
  const list = frames.map((frame, index) => `file '${frame.file}'\nduration ${((frames[index + 1]?.time ?? end) - frame.time).toFixed(4)}`);
  writeFileSync(join(folder, 'list.txt'), `${list.join('\n')}\nfile '${frames.at(-1)!.file}'\n`);
  const length = end - frames[0]!.time;
  const background = theme === 'dark' ? '0x14151f' : 'white';
  const out = join(OUT, language);
  mkdirSync(out, { recursive: true });
  const video = join(out, `${guide.name}-${theme}.mp4`);
  const fades = `fade=t=in:st=0:d=${FADE}:color=${background},fade=t=out:st=${(length - FADE).toFixed(2)}:d=${FADE}:color=${background}`;
  // Ends with the fade: the list has the last frame twice, as its duration only counts with one after it
  await $`ffmpeg -loglevel error -y -f concat -safe 0 -i ${join(folder, 'list.txt')} -vf ${`fps=${FPS},scale=trunc(iw/2)*2:trunc(ih/2)*2,${fades},${COLORS}`} -c:v libx264 -preset slow -crf 27 -g ${FPS * KEYFRAME_EVERY} -t ${length.toFixed(2)} -movflags +faststart -an ${video}`;
  // The still, for those who'd rather have less motion and while the video loads: its end, where everything is done
  await $`ffmpeg -loglevel error -y -i ${frames.at(-1)!.file} -c:v libwebp -quality 80 ${join(out, `${guide.name}-${theme}.webp`)}`;
  rmSync(folder, { recursive: true, force: true });
  console.log(`${language}/${guide.name}-${theme} (${length.toFixed(1)}s)`);
}

const browser = await chromium.launch({ channel: 'chrome' });
const running: Subprocess[] = [];
const failed: string[] = [];
try {
  for (const language of languages) {
    const server = guideServer(language, USERS);
    const dashboard = await start(
      ['node', '--import', join(import.meta.dir, 'discord-mock.ts'), 'node_modules/.bin/next', 'start', '-p', String(DASHBOARD_PORT)],
      {
        DASHBOARD_URL,
        BOT_API_URL: `http://localhost:${API_PORT}`,
        BOT_API_SECRET: SECRET,
        DISCORD_CLIENT_ID: IDS.bot,
        DISCORD_CLIENT_SECRET: 'guide',
        SESSION_SECRET: crypto.randomUUID() + crypto.randomUUID(),
        GUIDE_USER: ALEX.id,
        GUIDE_USER_AVATAR: AVATAR_HASH,
        GUIDE_SERVER: IDS.guild,
        GUIDE_SERVER_NAME: server.name,
        GUIDE_SERVER_ICON: GUIDE_PICTURES.icon,
      },
      DASHBOARD,
      /Ready in/,
    );
    running.push(dashboard);
    for (const guide of guides) {
      for (const theme of themes) {
        await resetDatabase(guide);
        // A new one for each recording, as the bot keeps some settings in memory, which the emptied database would contradict
        const api = await start(
          ['bun', 'run', join(import.meta.dir, 'server.ts')],
          { DATABASE_URL: databaseUrl, API_SECRET: SECRET, GUIDE_API_PORT: String(API_PORT), GUIDE_LANGUAGE: language, GUIDE_PICTURES: PICTURES },
          ROOT,
          /ready/,
        );
        try {
          await record(browser, guide, language, theme);
        } catch (error) {
          // The others are still recorded, so one broken step doesn't cost all of them
          failed.push(error instanceof Error ? `${error.message}: ${error.cause instanceof Error ? error.cause.message.split('\n')[0] : ''}` : String(error));
          console.error(failed.at(-1));
        } finally {
          api.kill();
          await api.exited;
        }
      }
    }
    dashboard.kill();
    await dashboard.exited;
  }
} finally {
  for (const child of running) child.kill();
  await browser.close();
  rmSync(WORK, { recursive: true, force: true });
}
if (failed.length > 0) {
  console.error(`${failed.length} failed:\n${failed.join('\n')}`);
  process.exitCode = 1;
}
