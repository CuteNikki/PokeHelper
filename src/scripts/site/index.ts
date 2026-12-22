/**
 * The bot's messages on the website, in every language: the scenes in scenes.ts are played against the real commands like
 * `bun run preview` does, and their messages drawn as HTML in Discord's layout, which the website shows as it is, so their
 * text stays sharp and can be selected. Discord's theme follows the site's, from the same styles.
 *
 * Usage: `bun run site-messages`. Needs Docker for the preview's database. Writes into the dashboard:
 * - src/lib/discord-messages.json: the HTML of each view, by language and name
 * - src/app/discord.css: the preview's styles, only within `.discord-view`, with postcss from the dashboard
 * - public/discord/: the pictures in them, like avatars, emojis and rank cards, named by their content
 * - src/lib/discord/: the bot's code the website runs too, see code.ts
 */
import { $ } from 'bun';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from 'playwright-core';

import { prepareDatabase, startDatabase } from '../preview/database';
import { highlightCode } from '../preview/highlight';
import { renderPage, type Frame } from '../preview/page';
import { copySharedCode } from './code';
import { toWebp } from './pictures';
import type { SiteScene } from './scenes';

const LANGUAGES = { en: 'en-US', de: 'de' } as const;
/** The class of the element the messages are in on the website, which their styles are kept within. */
const SCOPE = '.discord-view';

const root = process.cwd();
const dashboard = join(root, 'dashboard');
const work = join(root, 'out', 'site');
const filesDir = join(dashboard, 'public', 'discord');
rmSync(filesDir, { recursive: true, force: true });
mkdirSync(filesDir, { recursive: true });
mkdirSync(work, { recursive: true });

/** The steps as members see them on the website, without "used /command" above replies to commands. */
const plain = (frame: Frame): Frame => ({ ...frame, messages: frame.messages.map((message) => ({ ...message, usedBy: undefined })) });

/** The made-up members' pictures where the messages point to Discord for them. */
const withAvatars = (html: string, frame: Frame) =>
  html.replace(/https:\/\/cdn\.discordapp\.com\/avatars\/(\d+)\/preview\.\w+(\?[^"']*)?/g, (url, id: string) => frame.names.users[id]?.avatar ?? url);

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/jpeg': 'jpg' };

/** Files by where they came from, so each is fetched and written once. */
const files = new Map<string, string>();

/** Keep a picture on the website instead of inline or on another site, which the website then loads from itself. */
async function keep(source: string, isAvatar: boolean): Promise<string> {
  const known = files.get(source);
  if (known) return known;
  let data: Buffer;
  let type: string;
  if (source.startsWith('data:')) {
    const [, mime, base64] = /^data:([^;,]+);base64,(.*)$/s.exec(source) ?? [];
    if (!mime || !base64) throw new Error(`Can't read ${source.slice(0, 40)}`);
    data = Buffer.from(base64, 'base64');
    type = mime;
  } else {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`${source} answered ${response.status}`);
    data = Buffer.from(await response.arrayBuffer());
    type = response.headers.get('content-type')?.split(';')[0] ?? '';
  }
  if (type === 'image/png') {
    data = await toWebp(data, { isAvatar });
    type = 'image/webp';
  }
  const extension = EXTENSIONS[type];
  if (!extension) throw new Error(`Unknown kind of picture ${type} from ${source.slice(0, 60)}`);
  const name = `${createHash('sha256').update(data).digest('hex').slice(0, 16)}.${extension}`;
  await Bun.write(join(filesDir, name), data);
  const path = `/discord/${name}`;
  files.set(source, path);
  return path;
}

/** The HTML with its pictures kept on the website. */
async function withKeptFiles(html: string): Promise<string> {
  let result = html;
  for (const [attribute, value] of new Set([...html.matchAll(/src="([^"]+)"/g)].map((match) => [match[0], match[1]!] as const))) {
    const isAvatar = new RegExp(`class="(reply-)?avatar" ${RegExp.escape(attribute)}`).test(html);
    result = result.replaceAll(attribute, `src="${await keep(value.replaceAll('&amp;', '&'), isAvatar)}"`);
  }
  return result;
}

/** Discord's root font size, which page.css's rem values are measured against. */
const DISCORD_ROOT_PX = 16;
/** The root font size steps of the dashboard's globals.css (html), as zoom: keep them in step with it. */
const ROOT_STEPS = [
  ['120rem', 1.125],
  ['150rem', 1.3125],
] as const;
/** Below this width the windows are too narrow for a name, badge and time on one line, so messages are a bit smaller there. */
/** What the reset is undone in: inside messages, but not in the site's own controls put in them. */
const MESSAGE = ':where(:not([data-site-ui], [data-site-ui] *))';
const NARROW: readonly [string, number] = ['40rem', 0.875];

/** The part of the dashboard's postcss used here, which the bot doesn't need otherwise. */
interface CssRule {
  selectors: string[];
  parent?: { type: string; name?: string };
  remove: () => void;
}
interface Postcss {
  parse: (css: string) => { walkRules: (visit: (rule: CssRule) => void) => void; toString: () => string };
}

/** The preview's styles, only within the scope, in the site's theme: Discord's dark one with the site's dark one. */
async function scopedStyles(): Promise<string> {
  const postcss = ((await import(join(dashboard, 'node_modules', 'postcss'))) as { default: Postcss }).default;
  const tree = postcss.parse(readFileSync(join(root, 'src', 'scripts', 'preview', 'page.css'), 'utf8'));
  tree.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && rule.parent.name?.endsWith('keyframes')) return;
    // The preview's reset, which Tailwind's already does on the site. Unlayered it would beat the site's own classes on
    // controls put inside, like the editor's margins and paddings
    if (rule.selectors.join() === '*') return rule.remove();
    rule.selectors = rule.selectors.map((selector) => {
      if (selector.startsWith('.theme-dark')) return selector.replace('.theme-dark', `:root.dark ${SCOPE}`);
      if (selector.startsWith('.theme-light')) return selector.replace('.theme-light', `:root:not(.dark) ${SCOPE}`);
      if (selector === 'body' || selector === 'html') return SCOPE;
      return `${SCOPE} ${selector}`;
    });
  });
  // page.css mixes rem and px the way Discord does, which only adds up with Discord's root size. The site's root grows on
  // big screens, so rem becomes Discord's px here and the whole message is zoomed instead, at the site's own steps.
  const styles = tree.toString().replace(/(-?\d*\.?\d+)rem\b/g, (_, value: string) => `${Number(value) * DISCORD_ROOT_PX}px`);
  // gg sans is Discord's own and can't be shipped, so without it on the server, the site uses Discord's fallback, Noto Sans, which it loads itself
  const site = `
/* The preview has its own small reset, so what the site's (Tailwind's) adds is undone inside messages: emojis stay inline,
   controls keep their fonts. Not all: revert, which would also undo SVG attributes like fill. In Tailwind's base layer, after
   its reset and above it by the scope's class, so the site's own classes still style controls put inside, like the editor's.
   The site's own controls in a message, marked with data-site-ui, keep Tailwind's reset that they're made for. */
@layer base {
  ${SCOPE} ${MESSAGE}:where(*) { border: revert; }
  ${SCOPE} ${MESSAGE}:where(img, svg, video, canvas) { display: revert; vertical-align: revert; }
  ${SCOPE} ${MESSAGE}:where(button, input, select, textarea) { font: revert; color: revert; background: revert; border-radius: revert; letter-spacing: revert; }
  ${SCOPE} ${MESSAGE}:where(h1, h2, h3, h4, h5, h6) { font-size: revert; font-weight: revert; }
  ${SCOPE} ${MESSAGE}:where(a) { color: revert; text-decoration: revert; }
  ${SCOPE} ${MESSAGE}:where(ol, ul, menu) { list-style: revert; }
  ${SCOPE} ${MESSAGE}:where(table) { border-collapse: revert; border-color: revert; text-indent: revert; }
  ${SCOPE} ${MESSAGE}:where(hr) { height: revert; color: revert; border-top-width: revert; }
}
/* A profile on its own, like the bot's on the dashboard, in the page instead of beside a member list */
${SCOPE} .profile.standalone { position: static; }
/* Even room above the first message and below the last one */
${SCOPE} .chat { padding: ${DISCORD_ROOT_PX}px 0; }
${SCOPE} .chat > :first-child, ${SCOPE} .chat > :first-child .message { margin-top: 0; }
${SCOPE} { font-family: 'gg sans', var(--font-noto-sans), 'Noto Sans', sans-serif; text-align: left; }
/* Role colors are made for Discord's dark theme, and some are too light to read on its light one: there they're darkened
   as far as they need to be readable (4.5:1), keeping their hue */
:root:not(.dark) ${SCOPE} .username { color: oklch(from var(--name-color, var(--text-strong)) min(l, 0.5) c h); }
:root:not(.dark) ${SCOPE} .mention.role { color: oklch(from var(--role-color) min(l, 0.5) c h); }
@media (width < ${NARROW[0]}) { ${SCOPE} { zoom: ${NARROW[1]}; } }
${ROOT_STEPS.map(([width, scale]) => `@media (width >= ${width}) { ${SCOPE} { zoom: ${scale}; } }`).join('\n')}`;
  return `/* Made by \`bun run site-messages\` in the bot's folder from src/scripts/preview/page.css. Don't change it here. */\n${styles}\n${site}\n`;
}

/**
 * The preview's markdown, for the dashboard's message editor, so both show a text the same way. Its emojis come from the
 * website itself, as the privacy policy promises everything but Discord's own pictures does.
 */
await startDatabase();
const url = await prepareDatabase('preview_site', root);
const { SCENES } = (await import('./scenes')) as { SCENES: SiteScene[] };
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage();
const views: Record<string, Record<string, string>> = {};

for (const [language, locale] of Object.entries(LANGUAGES)) {
  const file = join(work, `${language}.json`);
  const run = await $`bun run src/scripts/preview/run.ts ${file}`
    .env({ ...process.env, DATABASE_URL: url, PREVIEW_LOCALE: locale, PREVIEW_SCENES: join(import.meta.dir, 'scenes.ts') })
    .nothrow();
  if (run.exitCode !== 0) throw new Error(`The scenes failed in ${language}`);
  const frames = (await Bun.file(file).json()) as Frame[];
  const shown: Record<string, string> = (views[language] = {});

  for (const scene of SCENES) {
    const steps = frames.filter((frame) => frame.scene === scene.name);
    for (const [index, list] of Object.entries(scene.views)) {
      const frame = steps[Number(index)];
      if (!frame) throw new Error(`${scene.name} has no step ${index}`);
      for (const { name, messages } of list) {
        const picked = plain({ ...frame, messages: frame.messages.filter((_, number) => !messages || messages.includes(number + 1)) });
        // Laid out and highlighted like in a preview, then only its messages are kept
        await page.setContent(withAvatars(await highlightCode(renderPage([{ frame: picked }], 'dark')), frame), { waitUntil: 'networkidle' });
        shown[name] = await withKeptFiles((await page.locator('.chat').innerHTML()).trim());
      }
    }
  }
}
await browser.close();
await Bun.write(join(dashboard, 'src', 'lib', 'discord-messages.json'), `${JSON.stringify(views, null, 2)}\n`);
await Bun.write(join(dashboard, 'src', 'app', 'discord.css'), await scopedStyles());
await copySharedCode();
rmSync(work, { recursive: true, force: true });
console.log(`${Object.values(views).reduce((sum, list) => sum + Object.keys(list).length, 0)} views, ${new Set(files.values()).size} files`);
process.exit(0);
