import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { highlightsOf, openingOf, partsOf, plain } from './markdown-parts';

describe('plain', () => {
  test('keeps only the words', () => {
    expect(plain('**[Giveaways](/docs/giveaways) in the dashboard.** Use `/giveaway`.')).toBe('Giveaways in the dashboard. Use /giveaway.');
    expect(plain('_Last updated: today_')).toBe('Last updated: today');
  });
});

describe('partsOf', () => {
  test('splits at second titles and leaves out what is before', () => {
    expect(partsOf('# Title\n\nIntro\n\n## One\n\nFirst\n\nSecond\n\n## Two')).toEqual([
      { title: 'One', body: 'First\n\nSecond' },
      { title: 'Two', body: '' },
    ]);
  });
});

describe('openingOf', () => {
  test('is the first paragraph', () => {
    expect(openingOf('No. [Really](/x).\n\nMore')).toBe('No. Really.');
  });
  test('skips pictures and code', () => {
    expect(openingOf('![Alt](x)\n\n```commands\nafk\n```\n\nWords')).toBe('Words');
    expect(openingOf('```commands\nafk\n```')).toBe('');
  });
});

describe('highlightsOf', () => {
  test.each(['en', 'de'])('%s: finds news in the newest part of the changelog', (locale) => {
    const [newest] = partsOf(readFileSync(join(import.meta.dir, '..', '..', 'texts', locale, 'changelog.md'), 'utf8'));
    expect(highlightsOf(newest.body).length).toBeGreaterThan(0);
  });
  test('leaves out bold text inside of a paragraph', () => {
    expect(highlightsOf('**New [look](/x).** Open it with **Settings**.\n\nNo **news** here.')).toEqual(['New look']);
  });
});
