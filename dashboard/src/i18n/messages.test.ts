import { describe, expect, test } from 'bun:test';

import de from '@/i18n/messages/de.json';
import en from '@/i18n/messages/en.json';

/** Texts of messages to start from, which are read as they are, so their placeholders aren't quoted. */
const RAW = ['editor.exampleText.', 'editor.ticketExampleText.', 'editor.lineExample.'];
/** A bot placeholder that next-intl would take for a value of its own and fail on, as it has a dot or a format. Quoted braces are fine. */
const UNQUOTED = /(?<!')\{\w+(\.\w+|:\w+)+\}/;

const textsOf = (value: unknown, path = ''): [string, string][] =>
  typeof value === 'string' ? [[path, value]] : Object.entries(value as object).flatMap(([key, each]) => textsOf(each, path ? `${path}.${key}` : key));

describe('texts', () => {
  test.each([
    ['en', en],
    ['de', de],
  ])('%s: placeholders that are shown as they are have quoted braces', (_, messages) => {
    const broken = textsOf(messages).filter(([path, text]) => UNQUOTED.test(text) && !RAW.some((start) => path.startsWith(start)));
    expect(broken.map(([path]) => path)).toEqual([]);
  });
});
