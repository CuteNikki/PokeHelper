import { beforeAll, expect, test } from 'bun:test';

import { initI18Next } from 'utility/i18next';

import { buildReference, REFERENCE_FILE, writeReference } from '../../../src/scripts/docs/reference';

beforeAll(() => initI18Next());

test("the documentation's reference matches the bot, or `bun run docs` has to be run", async () => {
  expect(await Bun.file(REFERENCE_FILE).text()).toBe(writeReference(await buildReference()));
});

test('every command and setting is described', async () => {
  const { commands, settings, placeholders, dateStyles } = await buildReference();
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
