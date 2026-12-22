/**
 * The bot's code the website runs too, copied into the dashboard, as Next only builds what's in its own folder: the preview's markdown,
 * the helpers for a message's parts, and how it reads counted numbers and levels, for trying them out. `bun run site-code` copies them, and
 * `bun run site-messages` does too.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..', '..');
const header = (from: string) => `// Made by \`bun run site-code\` in the bot's folder from ${from}. Don't change it here.\n`;

/** Each copy in the dashboard, with what it's made from. */
export function sharedCode(): { file: string; content: string }[] {
  const markdown = readFileSync(join(root, 'src', 'scripts', 'preview', 'markdown.ts'), 'utf8');
  const cdn = /^const TWEMOJI = '[^']+';$/m;
  if (!cdn.test(markdown)) throw new Error("markdown.ts doesn't say where Twemoji's pictures are anymore");

  const parts = readFileSync(join(root, 'src', 'utility', 'messages', 'parts.ts'), 'utf8');
  // The types are the API's for the dashboard, which it imports from the bot
  const types = /^import type \{ ([^}]+) \} from '\.\/types';$/m;
  if (!types.test(parts)) throw new Error("parts.ts doesn't import its types from ./types anymore");

  const lib = join(root, 'dashboard', 'src', 'lib', 'discord');
  const copy = (file: string, from: string) => ({ file: join(lib, file), content: header(from) + readFileSync(join(root, from), 'utf8') });
  return [
    { file: join(lib, 'markdown.ts'), content: header('src/scripts/preview/markdown.ts') + markdown.replace(cdn, "const TWEMOJI = '/emoji/';") },
    { file: join(lib, 'parts.ts'), content: header('src/utility/messages/parts.ts') + parts.replace(types, "import type { $1 } from 'bot/api';") },
    copy('counting.ts', 'src/utility/counting/parse.ts'),
    copy('xp.ts', 'src/utility/leveling/xp.ts'),
  ];
}

export async function copySharedCode() {
  for (const { file, content } of sharedCode()) await Bun.write(file, content);
}

if (import.meta.main) await copySharedCode();
