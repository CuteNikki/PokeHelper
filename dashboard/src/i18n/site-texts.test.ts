import { expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import en from '@/i18n/messages/en.json';
import { SITE_TEXTS } from '@/i18n/site-texts';

const SRC = join(import.meta.dir, '..');
const APP = join(SRC, 'app');
const DASHBOARD = join(APP, 'dashboard');
const transpilers = { ts: new Bun.Transpiler({ loader: 'ts' }), tsx: new Bun.Transpiler({ loader: 'tsx' }) };

/** The file of ours that an import leads to, or undefined for a package. */
function fileOf(from: string, path: string) {
  const base = path.startsWith('@/') ? join(SRC, path.slice(2)) : path.startsWith('.') ? join(dirname(from), path) : null;
  return base === null ? undefined : [`${base}.tsx`, `${base}.ts`].find((file) => existsSync(file));
}

/** The files that run in the browser on the pages outside the dashboard: the ones marked for it, and all they import. */
function browserFiles() {
  const seen = new Set<string>();
  const found = new Set<string>();
  function follow(file: string, isImportedInBrowser: boolean) {
    const code = readFileSync(file, 'utf8');
    // Actions stay on the server
    if (/^'use server'/.test(code)) return;
    const inBrowser = isImportedInBrowser || /^'use client'/.test(code);
    const key = `${file} ${inBrowser}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (inBrowser) found.add(file);
    for (const { path } of transpilers[file.endsWith('x') ? 'tsx' : 'ts'].scanImports(code)) {
      const next = fileOf(file, path);
      if (next) follow(next, inBrowser);
    }
  }
  for (const entry of readdirSync(APP, { recursive: true, withFileTypes: true })) {
    if (entry.name.endsWith('.tsx') && !entry.parentPath.startsWith(DASHBOARD)) follow(join(entry.parentPath, entry.name), false);
  }
  return [...found];
}

test('pages outside the dashboard get every text their components in the browser use', () => {
  const missing: string[] = [];
  for (const file of browserFiles()) {
    // Anything written like a text's key, as keys are also kept in lists
    for (const [, , name = ''] of readFileSync(file, 'utf8').matchAll(/(['`])([a-zA-Z]+)(?=\.|\1)/g)) {
      // The developers' part of an address
      if (name === 'admin') continue;
      if (name in en && !(SITE_TEXTS as readonly string[]).includes(name)) missing.push(`${name} in ${relative(SRC, file)}`);
    }
  }
  expect([...new Set(missing)]).toEqual([]);
});
