/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';

import { continueList, type Edit, indentLines, link, toggleLines, wrap } from './markdown-edit';

/** A text with | where the cursor is, or [ and ] around what's selected, as an edit. */
function at(marked: string): Edit {
  const text = marked.replace(/[|[\]]/g, '');
  const caret = marked.indexOf('|');
  if (caret !== -1) return { text, from: caret, to: caret };
  return { text, from: marked.indexOf('['), to: marked.indexOf(']') - 1 };
}

/** An edit written the same way, to compare with. */
function show({ text, from, to }: Edit) {
  if (from === to) return text.slice(0, from) + '|' + text.slice(from);
  return text.slice(0, from) + '[' + text.slice(from, to) + ']' + text.slice(to);
}

const run = <A extends unknown[]>(change: (text: string, from: number, to: number, ...rest: A) => Edit | null, marked: string, ...rest: A) => {
  const { text, from, to } = at(marked);
  const edit = change(text, from, to, ...rest);
  return edit && show(edit);
};

describe('wrap', () => {
  test('puts marks around what is selected, and takes them away again', () => {
    expect(run(wrap, 'say [hi] now', '**')).toBe('say **[hi]** now');
    expect(run(wrap, 'say **[hi]** now', '**')).toBe('say [hi] now');
    expect(run(wrap, '[code]', '```\n', '\n```')).toBe('```\n[code]\n```');
  });
});

describe('link', () => {
  test('selects the address to be typed over', () => {
    expect(run(link, 'see [the docs]')).toBe('see [the docs]([https://])');
    expect(run(link, 'see |')).toBe('see [|](https://)');
  });
});

describe('toggleLines', () => {
  test('gives lines a format, replacing the one they had', () => {
    expect(run(toggleLines, 'Hel|lo', 'heading1')).toBe('# Hel|lo');
    // At the very start, before an empty first line
    expect(run(toggleLines, '|\nhello', 'heading1')).toBe('# |\nhello');
    expect(run(toggleLines, '## Hel|lo', 'heading1')).toBe('# Hel|lo');
    expect(run(toggleLines, '[one\ntwo]', 'numbered')).toBe('[1. one\n2. two]');
    expect(run(toggleLines, '[- one\n* two]', 'quote')).toBe('[> one\n> two]');
  });

  test('takes the format away when all lines have it', () => {
    expect(run(toggleLines, '-# sm|all', 'subtext')).toBe('sm|all');
    expect(run(toggleLines, '[- one\n* two]', 'bullet')).toBe('[one\ntwo]');
  });

  test('leaves out a line that the selection only reaches the start of', () => {
    expect(run(toggleLines, '[one\n]two', 'bullet')).toBe('[- one]\ntwo');
  });
});

describe('continueList', () => {
  test('starts the next item the same way', () => {
    expect(run(continueList, '- one|')).toBe('- one\n- |');
    expect(run(continueList, '  * one|')).toBe('  * one\n  * |');
    expect(run(continueList, '> quoted|')).toBe('> quoted\n> |');
  });

  test('counts numbered ones up', () => {
    expect(run(continueList, '9. nine|')).toBe('9. nine\n10. |');
  });

  test('ends the list in an empty item', () => {
    expect(run(continueList, '- one\n- |')).toBe('- one\n|');
  });

  test('does nothing outside of lists, before the marker or with a selection', () => {
    expect(run(continueList, 'plain|')).toBeNull();
    expect(run(continueList, '|- one')).toBeNull();
    expect(run(continueList, '- [one]')).toBeNull();
  });
});

describe('indentLines', () => {
  test('moves list items in and out by a level', () => {
    expect(run(indentLines, '- o|ne', false)).toBe('  - o|ne');
    expect(run(indentLines, '[- one\n- two]', false)).toBe('[  - one\n  - two]');
    expect(run(indentLines, '  - o|ne', true)).toBe('- o|ne');
  });

  test('keeps Shift+Tab in a list that is all the way out', () => {
    expect(run(indentLines, '- o|ne', true)).toBe('- o|ne');
  });

  test('leaves Tab alone outside of lists', () => {
    expect(run(indentLines, 'pla|in', false)).toBeNull();
  });
});
