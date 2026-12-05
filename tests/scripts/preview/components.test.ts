import { expect, test } from 'bun:test';
import { ComponentType } from 'discord.js';

import { component } from '../../../src/scripts/preview/components';
import type { Names } from '../../../src/scripts/preview/markdown';

const names: Names = { users: {}, channels: {}, roles: {}, commands: {}, emojis: {}, locale: 'en-GB', timeZone: 'Europe/Berlin' };
const gallery = (count: number) =>
  component(
    { type: ComponentType.MediaGallery, items: Array.from({ length: count }, (_, i) => ({ media: { url: `https://example.com/${i}.png` } })) },
    names,
    {},
  );
/** The gallery's rows in order, by kind. */
const rows = (html: string) => [...html.matchAll(/class="gallery-(wide|pair|four|grid)"/g)].map(([, kind]) => kind);
const pictures = (html: string) => html.match(/<img /g)?.length ?? 0;

test("galleries follow Discord's layouts for each number of pictures", () => {
  expect(gallery(1)).toContain('gallery single');
  expect(gallery(3)).toContain('<div class="gallery-three">');
  expect(gallery(3)).toContain('<div class="gallery-stack">');
  const layouts: Record<number, string[]> = {
    2: ['pair'],
    4: ['four'],
    5: ['pair', 'grid'],
    6: ['grid'],
    7: ['wide', 'grid'],
    8: ['pair', 'grid'],
    9: ['grid'],
    10: ['wide', 'grid'],
  };
  for (const [count, expected] of Object.entries(layouts)) {
    const html = gallery(Number(count));
    expect(rows(html)).toEqual(expected);
    expect(pictures(html)).toBe(Number(count));
  }
});
