import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { Locale } from '@/i18n/locales';

/** The site's long texts, as Markdown in folders next to the code, with one for each language. */
export const readText = (folder: 'docs' | 'legal' | 'texts', name: string, locale: Locale) =>
  readFile(path.join(process.cwd(), folder, locale, `${name}.md`), 'utf8');
