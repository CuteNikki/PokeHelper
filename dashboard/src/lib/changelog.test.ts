import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { newsOf } from '@/lib/changelog';
import { partsOf, plain } from '@/lib/markdown-parts';

const read = (locale: string) => partsOf(readFileSync(path.join(import.meta.dir, `../../texts/${locale}/changelog.md`), 'utf8'));

describe('newsOf', () => {
  test('makes a card of what has a page, with its title apart', () => {
    expect(newsOf('**[Tags](/docs/tags).** Save answers.\n\n**Small.** Nothing to read on.')).toEqual({
      cards: [{ title: '[Tags](/docs/tags)', text: 'Save answers.', about: '/docs/tags', isWide: true }],
      notes: ['**Small.** Nothing to read on.'],
    });
  });

  test('keeps a sentence whole when its first words are the name', () => {
    const [card] = newsOf('- **[Birthdays](/docs/birthdays)** are announced on the day.').cards;
    expect(card).toMatchObject({ title: null, text: '**[Birthdays](/docs/birthdays)** are announced on the day.' });
  });

  test('keeps a list with the paragraph it explains', () => {
    const { cards, notes } = newsOf('**A website.** It has a [guide](/docs).\n\n- One\n- Two\n\nEasier to write in:\n\n- Three');
    expect(cards).toEqual([{ title: 'A website', text: 'It has a [guide](/docs).\n\n- One\n- Two', about: null, isWide: true }]);
    expect(notes).toEqual(['Easier to write in:\n\n- Three']);
  });

  test('puts only short ones beside each other, without leaving a gap', () => {
    const short = '**[Tags](/docs/tags).** Short.';
    const long = `**[Tags](/docs/tags).** ${'Long. '.repeat(100)}`;
    const widths = (...texts: string[]) => newsOf(texts.join('\n\n')).cards.map(({ isWide }) => isWide);
    expect(widths(short, short, short)).toEqual([false, false, true]);
    expect(widths(short, long, short, short)).toEqual([true, true, false, false]);
  });

  test('loses nothing of the changelog, which is the same in every language', () => {
    const letters = (text: string) => [...plain(text).replace(/[^\p{L}\p{N}]/gu, '')].sort().join('');
    const [en, de] = ['en', 'de'].map((locale) =>
      read(locale).map(({ body }) => {
        const { cards, notes } = newsOf(body);
        expect(letters([...cards.flatMap(({ title, text }) => [title ?? '', text]), ...notes].join('\n\n'))).toBe(letters(body));
        return { about: cards.map(({ about }) => about), notes: notes.length };
      }),
    );
    expect(de).toEqual(en);
  });
});
