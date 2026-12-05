import { expect, test } from 'bun:test';

import { embed, fieldColumns, footerTime } from '../../../src/scripts/preview/embeds';

test('inline fields share rows of up to 3, the others take a row of their own', () => {
  // The same fields and columns as in a real Discord embed
  const fields = [true, true, true, false, true, true].map((inline) => ({ inline }));
  expect(fieldColumns(fields)).toEqual(['1 / 5', '5 / 9', '9 / 13', '1 / 13', '1 / 7', '7 / 13']);
  expect(fieldColumns([{ inline: true }, { inline: false }, { inline: true }])).toEqual(['1 / 13', '1 / 13', '1 / 13']);
});

test("the footer's time reads like Discord's", () => {
  const names = { locale: 'en-GB', timeZone: 'Europe/Berlin' };
  const now = new Date('2026-12-05T21:34:00Z');
  expect(footerTime('2026-12-05T21:34:48Z', names, now)).toBe('Today at 22:34');
  expect(footerTime('2026-12-04T08:05:00Z', names, now)).toBe('Yesterday at 09:05');
  expect(footerTime('2026-11-20T08:05:00Z', names, now)).toBe('20/11/2026 09:05');
});

test("a link preview's site is named above its title", () => {
  const names = { users: {}, channels: {}, roles: {}, commands: {}, emojis: {}, locale: 'en-GB', timeZone: 'Europe/Berlin' };
  const html = embed({ provider: { name: 'GitHub' }, title: 'A repo', url: 'https://github.com' }, names, (url) => url);
  expect(html).toMatch(/<div class="embed-provider"><span class="embed-provider-name">GitHub<\/span><\/div><div class="embed-title">/);
});
