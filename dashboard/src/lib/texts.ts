import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';

/** The site's long texts, as Markdown in folders next to the code. */
export const readText = (folder: 'docs' | 'legal', name: string) => readFile(path.join(process.cwd(), folder, `${name}.md`), 'utf8');
