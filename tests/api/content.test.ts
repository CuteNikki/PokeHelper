import { describe, expect, test } from 'bun:test';

import { asWelcomeContentInput } from 'api/content';
import { ApiError } from 'api/error';

const picture = (url: string) => ({ id: 'p', source: { url }, description: null, spoiler: false });
const text = (value: string | null, extra = {}) => ({ id: 't', type: 'text', text: value, accessory: null, ...extra });
const button = (action: unknown, extra = {}) => ({ id: 'b', label: 'Go', emoji: null, color: 'primary', action, ...extra });
const buttons = (...list: unknown[]) => ({ id: 'r', type: 'buttons', buttons: list });
const content = (...blocks: unknown[]) => ({ color: null, blocks });

/** The code it's refused with, or null if it's taken. */
function refusal(value: unknown) {
  try {
    asWelcomeContentInput(value);
    return null;
  } catch (error) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
}

describe('asWelcomeContentInput', () => {
  test('takes what the page sends', () => {
    const sent = {
      color: 255,
      blocks: [
        text(null, { accessory: { type: 'picture', picture: picture('{user.avatar}') } }),
        { id: 'g', type: 'pictures', pictures: [picture('https://example.com/a.png')] },
        { id: 'd', type: 'divider', line: true, spacing: 'large' },
        buttons(button({ type: 'link', url: 'https://example.com' }), button({ type: 'role', roleId: '12345678901234567', mode: 'toggle' }, { id: 'c' })),
      ],
    };
    expect(asWelcomeContentInput(sent)).toEqual(sent as ReturnType<typeof asWelcomeContentInput>);
  });

  test('copies only what it knows', () => {
    const sent = content({ ...text('Hi'), extra: 1 });
    expect(asWelcomeContentInput({ ...sent, other: true })).toEqual({ color: null, blocks: [{ id: 't', type: 'text', text: 'Hi', accessory: null }] });
  });

  test('leaves out blocks that show nothing, and refuses a message of only those', () => {
    expect(asWelcomeContentInput(content(text('  '), text('Hi'), buttons())).blocks).toHaveLength(1);
    for (const empty of [content(), content(text(' ')), content(buttons())]) expect(refusal(empty)).toBe('empty');
  });

  test('refuses links that are none', () => {
    expect(refusal(content(buttons(button({ type: 'link', url: 'javascript:alert(1)' }))))).toBe('link');
    expect(refusal(content({ id: 'g', type: 'pictures', pictures: [picture('http://example.com/a.png')] }))).toBe('link');
  });

  test('refuses what Discord would not take', () => {
    expect(refusal(content(text('x'.repeat(4001))))).toBe('tooLong');
    expect(refusal(content(text('x'.repeat(2500)), text('x'.repeat(2500))))).toBe('tooLong');
    const full = button({ type: 'link', url: 'https://example.com' });
    expect(refusal(content(...Array.from({ length: 10 }, () => buttons(full, full, full, full, full))))).toBe('tooMany');
  });

  test('refuses anything else', () => {
    const others = [
      null,
      'text',
      [],
      { color: 'red', blocks: [text('Hi')] },
      { color: 0x1000000, blocks: [text('Hi')] },
      content({ ...text('Hi'), id: 'a:b' }),
      content({ id: 'x', type: 'html', html: '<b>' }),
      content({ id: 'g', type: 'pictures', pictures: [{ ...picture('https://example.com/a.png'), source: { upload: 'someone-elses' } }] }),
      content(buttons(button({ type: 'message', messageId: 'x' }))),
      content(buttons(button({ type: 'role', roleId: 'everyone', mode: 'toggle' }))),
      content(buttons(button({ type: 'link', url: 'https://example.com' }, { label: '' }))),
    ];
    for (const value of others) expect([value, refusal(value)]).toEqual([value, 'invalid']);
  });
});
