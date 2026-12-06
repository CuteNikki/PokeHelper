/**
 * Pictures of the bot's messages as Discord shows them, without Discord: the scenes in scenes.ts are played against the real
 * commands and buttons with made-up data, and their replies drawn in Discord's layout. With --before, each picture shows the
 * messages of another commit next to the current ones, the uncommitted changes by default.
 *
 * Usage: `bun run preview [scene...] [--before [commit]] [--theme dark|light|both] [--width px] [--font-size px] [--screen WxH]`
 * --screen draws scenes with the window parts (channel and member lists) as a whole window of that size, like 1920x1080.
 * The pictures go to out/preview. Needs Docker for the throwaway database, see database.ts, which keeps running for the next
 * preview until `bun run preview --stop` removes it.
 * gg sans, Discord's font, isn't in the repository: put its woff2 files in fonts/discord to use it. Discord's icons for kinds of
 * files on file cards aren't either: put them in assets/discord as icon-file-<kind>.svg (code, document, webcode, unknown, ...).
 */
import { $ } from 'bun';
import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { chromium } from 'playwright-core';

import { prepareDatabase, removeDatabase, startDatabase } from './database';
import { highlightCode } from './highlight';
import { hasDiscordFont, renderPage, type Frame, type Theme } from './page';
import { MEMBER_LIST_WIDTH } from './members';
import { SIDEBAR_WIDTH } from './sidebar';

const args = process.argv.slice(2);
if (args.includes('--stop')) {
  await removeDatabase();
  process.exit(0);
}
const flag = (name: string) => args.indexOf(`--${name}`);
/** A flag's value, if the next argument isn't another flag. */
const valueOf = (name: string) => {
  const index = flag(name);
  const next = index === -1 ? undefined : args[index + 1];
  return next && !next.startsWith('--') ? next : undefined;
};
const flagValues = new Set(['before', 'theme', 'width', 'font-size', 'screen'].map(valueOf).filter(Boolean));
const scenes = args.filter((arg) => !arg.startsWith('--') && !flagValues.has(arg));
const before = flag('before') === -1 ? null : (valueOf('before') ?? 'HEAD');
const themeArg = valueOf('theme') ?? 'dark';
const themes: Theme[] = themeArg === 'both' ? ['dark', 'light'] : [themeArg as Theme];
const width = Number(valueOf('width') ?? 760);
/** Discord's chat font scaling, 16px unless changed in its appearance settings. */
const fontSize = Number(valueOf('font-size') ?? 16);
/** A window size like 1920x1080, which the pictures with the window parts fill: the chat gets the width the lists leave. */
const screen = valueOf('screen')
  ?.match(/^(\d+)x(\d+)$/)
  ?.slice(1)
  .map(Number) as [number, number] | undefined;
if (valueOf('screen') && !screen) throw new Error('--screen takes a size like 1920x1080');

const root = process.cwd();
const outDir = join(root, 'out', 'preview');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

if (!hasDiscordFont()) console.warn('gg sans is not in fonts/discord, so the text is in another font and wraps differently than in Discord');

/** Play the scenes in a checkout and read what they showed. */
async function play(cwd: string, database: string): Promise<Frame[]> {
  const url = await prepareDatabase(database, cwd);
  const file = join(outDir, `${database}.json`);
  const run = await $`bun run src/scripts/preview/run.ts ${file} ${scenes}`
    .cwd(cwd)
    .env({ ...process.env, DATABASE_URL: url })
    .nothrow();
  if (run.exitCode !== 0) throw new Error(`The scenes failed in ${cwd}`);
  return (await Bun.file(file).json()) as Frame[];
}

/** A checkout of an older commit with today's preview code in it, which plays the same scenes on that commit's messages. */
async function checkout(commit: string): Promise<string> {
  const dir = join(tmpdir(), 'pokehelper-preview-before');
  if (existsSync(dir)) await $`git worktree remove --force ${dir}`.cwd(root).nothrow().quiet();
  rmSync(dir, { recursive: true, force: true });
  await $`git worktree add --detach ${dir} ${commit}`.cwd(root).quiet();
  cpSync(join(root, 'src', 'scripts', 'preview'), join(dir, 'src', 'scripts', 'preview'), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  await $`bunx --bun prisma generate`.cwd(dir).quiet();
  return dir;
}

await startDatabase();
const after = await play(root, 'preview_after');
let earlier: Frame[] | null = null;
if (before) {
  const dir = await checkout(before);
  try {
    earlier = await play(dir, 'preview_before');
  } finally {
    await $`git worktree remove --force ${dir}`.cwd(root).nothrow().quiet();
  }
}

const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ viewport: { width, height: 1 } });
const counts = new Map<string, number>();
const written: string[] = [];
for (const [index, frame] of after.entries()) {
  const step = (counts.get(frame.scene) ?? 0) + 1;
  counts.set(frame.scene, step);
  const old = earlier?.find((other, otherIndex) => other.scene === frame.scene && otherIndex === index);
  const columns = earlier
    ? [
        { title: `Before (${before})`, frame: old ?? { ...frame, messages: [] } },
        { title: 'After', frame },
      ]
    : [{ frame }];
  // The chat keeps the width asked for, the channel and member lists beside it come on top
  const window = frame.sidebar ? screen : undefined;
  const columnWidth = window ? window[0] : width + (frame.sidebar ? SIDEBAR_WIDTH + MEMBER_LIST_WIDTH : 0);
  await page.setViewportSize({ width: earlier ? columnWidth * 2 : columnWidth, height: 1 });
  for (const theme of themes) {
    const name = `${frame.scene}-${step}${themes.length > 1 ? `-${theme}` : ''}`;
    const html = join(outDir, `${name}.html`);
    await Bun.write(html, await highlightCode(renderPage(columns, theme, fontSize, window?.[1])));
    await page.goto(`file://${html}`, { waitUntil: 'networkidle' });
    await page.evaluate('document.fonts.ready');
    const png = join(outDir, `${name}.png`);
    await page.screenshot({ path: png, fullPage: true });
    written.push(`${png}  ${frame.label}`);
  }
}
await browser.close();
console.log(written.join('\n'));
