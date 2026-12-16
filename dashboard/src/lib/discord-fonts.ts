import 'server-only';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Discord's own font, gg sans, which the bot's previews use too. It isn't in the repository, as it isn't free to use: without the files,
 * messages are in Noto Sans, which Discord falls back to as well. In the Docker image, the folder is mounted.
 */
const FOLDER = join(/* turbopackIgnore: true */ process.cwd(), '..', 'fonts', 'discord');
const FILE = /^gg-sans(-mono)?-(normal|medium|semibold|bold)(-italic)?\.woff2$/;
const WEIGHTS: Record<string, number> = { normal: 400, medium: 500, semibold: 600, bold: 700 };

const files = existsSync(FOLDER) ? readdirSync(FOLDER).filter((file) => FILE.test(file)) : [];
const urlOf = (file: string) => `/fonts/discord/${file}`;

/** Where a font's file is, or null if there's none of that name. */
export const discordFontPath = (file: string) => (files.includes(file) ? join(FOLDER, file) : null);

/** The font's faces, empty without the files. */
export const discordFontFaces = files
  .map((file) => {
    const [, mono, weight = '', italic] = FILE.exec(file) ?? [];
    const face = {
      'font-family': mono ? "'gg mono'" : "'gg sans'",
      'font-weight': WEIGHTS[weight],
      'font-style': italic ? 'italic' : 'normal',
      'font-display': 'swap',
      src: `url('${urlOf(file)}') format('woff2')`,
    };
    return `@font-face{${Object.entries(face)
      .map((entry) => entry.join(':'))
      .join(';')}}`;
  })
  .join('');

/** The ones nearly every message has, which are loaded early, so its text doesn't change after it's shown. */
export const commonDiscordFonts = files.filter((file) => !file.includes('mono') && !file.includes('italic')).map(urlOf);
