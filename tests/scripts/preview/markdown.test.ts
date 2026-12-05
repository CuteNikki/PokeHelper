import { expect, test } from 'bun:test';

import { formatTimestamp, inline, markdown, type Names } from '../../../src/scripts/preview/markdown';

const names: Names = {
  users: { '1': { name: 'Alex' } },
  channels: { '2': 'general' },
  roles: { '3': { name: 'Mods', color: '#ff0000' } },
  commands: {},
  emojis: { '4': 'data:image/png;base64,AA' },
  locale: 'en-GB',
  timeZone: 'Europe/Berlin',
};

test.each([
  ['**bold** and *italic*', '<strong>bold</strong> and <em>italic</em>'],
  ['__under__ ~~gone~~', '<u>under</u> <s>gone</s>'],
  ['a `code *not bold*` b', 'a <code class="inline">code *not bold*</code> b'],
  ['\\*not italic\\*', '*not italic*'],
  ['snake_case_name', 'snake_case_name'],
  ['[**6,071**](https://discord.com/x)', '<a href="https://discord.com/x"><strong>6,071</strong></a>'],
  ['<b> & "q"', '&lt;b&gt; &amp; &quot;q&quot;'],
])('%p as inline markdown', (text, html) => {
  expect(inline(text, names)).toBe(html);
});

test('mentions, commands and custom emojis show their names', () => {
  const html = inline('<@1> in <#2> for <@&3>, use </giveaway list:9> <:txt_gift_abcde:4>', names);
  expect(html).toContain('@Alex');
  expect(html).toContain('general');
  expect(html).toContain('style="--role-color:#ff0000">@Mods');
  expect(html).toContain('/giveaway list');
  expect(html).toContain('src="data:image/png;base64,AA"');
});

test('unicode emojis are Twemoji pictures, without the variation selector in the name', () => {
  expect(inline('🏆', names)).toContain('/1f3c6.svg');
  expect(inline('❤️', names)).toContain('/2764.svg');
});

test('headings, small text and lists are blocks of their own', () => {
  const html = markdown('### Title\nLine one\nLine two\n-# small\n- a\n- b', names);
  expect(html).toBe('<h3>Title</h3><span class="line">Line one\nLine two</span><small>small</small><ul><li>a</li><li>b</li></ul>');
});

test('quotes keep their lines together', () => {
  expect(markdown('> one\n> two\nafter', names)).toBe(
    '<div class="quote"><div class="quote-bar"></div><blockquote><span class="line">one\ntwo</span></blockquote></div><span class="line">after</span>',
  );
});

test('timestamps are relative or in the locale', () => {
  const now = Date.UTC(2026, 11, 5, 12);
  expect(formatTimestamp(now / 1000 + 3 * 3600, 'R', names, now)).toBe('in 3 hours');
  expect(formatTimestamp(now / 1000 - 25 * 86400, 'R', names, now)).toBe('25 days ago');
  // Worded like Discord's client: "a" instead of 1, and its rounding steps
  expect(formatTimestamp(now / 1000 - 10, 'R', names, now)).toBe('a few seconds ago');
  expect(formatTimestamp(now / 1000 + 3600, 'R', names, now)).toBe('in an hour');
  expect(formatTimestamp(now / 1000 - 30 * 86400, 'R', names, now)).toBe('a month ago');
  expect(formatTimestamp(now / 1000 - 26 * 86400, 'R', names, now)).toBe('a month ago');
  expect(formatTimestamp(now / 1000, 'f', names)).toBe('5 December 2026 at 13:00');
  expect(formatTimestamp(now / 1000, 'd', names)).toBe('05/12/2026');
});

test('a code block keeps the newline after it, and spoilers start hidden', () => {
  expect(markdown('```\nx\n```\n> q', names)).toBe(
    '<pre><code class="block">x</code></pre><span class="line">\n</span><div class="quote"><div class="quote-bar"></div><blockquote><span class="line">q</span></blockquote></div>',
  );
  expect(markdown('a ||b||', names)).toBe('<span class="line">a <span class="spoiler"><span class="spoiler-text">b</span></span></span>');
});
