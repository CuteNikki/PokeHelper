import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from 'bun:test';

import german from 'locales/de/messages.json';
import english from 'locales/en/messages.json';
import { CATALOG, CATALOG_GROUPS, HELP_CATEGORIES } from 'utility/catalog';
import { CATEGORY_ICONS } from 'utility/help';

const folders = (kind: string) =>
  readdirSync(join(import.meta.dir, '../../src/handlers', kind), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

test('every folder of commands is a category of the catalog, and every category has commands', () => {
  // A folder it doesn't list would be missing from /help, and one it lists without commands would be empty
  // Except the developers' commands, which /help doesn't show
  expect(
    folders('commands')
      .filter((folder) => folder !== 'dev')
      .sort(),
  ).toEqual(HELP_CATEGORIES.map(({ folder }) => folder).sort());
});

test('the folders of buttons and selects are named like the categories, which insights groups their use by', () => {
  const categories = new Set(HELP_CATEGORIES.map(({ folder }) => folder));
  // The settings panels and confirmations aren't a feature's, and insights names them on their own
  const shared = new Set(['settings', 'confirm']);
  for (const folder of [...folders('buttons'), ...folders('selects')]) expect(categories.has(folder) || shared.has(folder)).toBe(true);
});

test('every category has a name, a description and an icon in /help, and every group a heading', () => {
  for (const messages of [english, german]) {
    expect(Object.keys(messages.help.groups)).toEqual([...CATALOG_GROUPS]);
    // In the catalog's order, so the messages read like the menu
    expect(Object.keys(messages.help.categories)).toEqual(HELP_CATEGORIES.map(({ folder }) => folder));
    expect(Object.keys(messages.help.descriptions)).toEqual(HELP_CATEGORIES.map(({ folder }) => folder));
  }
  for (const { folder } of HELP_CATEGORIES) expect(CATEGORY_ICONS[folder]).toBeDefined();
});

test('every guide of the catalog is written in both languages', () => {
  for (const { slug, guide } of CATALOG) {
    if (guide === false) continue;
    for (const locale of ['en', 'de']) expect(existsSync(join(import.meta.dir, '../../dashboard/docs', locale, `${slug}.md`))).toBe(true);
  }
});
