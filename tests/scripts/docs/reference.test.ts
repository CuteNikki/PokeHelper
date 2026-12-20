import { beforeAll, expect, test } from 'bun:test';

import { initI18Next, supportedLanguages } from 'utility/i18next';

import { buildReference, CATALOG_FILE, referenceFile, writeCatalog, writeReference } from '../../../src/scripts/docs/reference';

beforeAll(() => initI18Next());

test.each(supportedLanguages)("the documentation's reference in %s matches the bot, or `bun run docs` has to be run", async (language) => {
  expect(await Bun.file(referenceFile(language)).text()).toBe(writeReference(await buildReference(language)));
});

test("the dashboard's list of what the bot can do matches the bot's, or `bun run docs` has to be run", async () => {
  expect(await Bun.file(CATALOG_FILE).text()).toBe(writeCatalog());
});

test.each(supportedLanguages)('every command and setting is described in %s', async (language) => {
  const { commands, settings, placeholders, dateStyles } = await buildReference(language);
  expect(commands.length).toBeGreaterThan(0);
  expect(commands.filter(({ kind, description }) => kind === 'slash' && !description)).toEqual([]);
  expect(Object.entries(settings).filter(([, entries]) => entries.length === 0)).toEqual([]);
  expect([...placeholders, ...dateStyles].filter(({ description }) => !description)).toEqual([]);
  expect(
    Object.values(settings)
      .flat()
      .filter(({ label, description }) => `${label}${description}`.includes('{{')),
  ).toEqual([]);
});
