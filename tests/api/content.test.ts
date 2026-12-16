import { describe, expect, test } from 'bun:test';

import { asDraftInput, asTicketContentInput, asWelcomeContentInput, checkShownMessages, withButtonEmojis } from 'api/content';
import { ApiError } from 'api/error';

const picture = (url: string) => ({ id: 'p', source: { url }, description: null, spoiler: false });
const text = (value: string | null, extra = {}) => ({ id: 't', type: 'text', text: value, accessory: null, ...extra });
const button = (action: unknown, extra = {}) => ({ id: 'b', label: 'Go', emoji: null, color: 'primary', action, ...extra });
const buttons = (...list: unknown[]) => ({ id: 'r', type: 'buttons', buttons: list });
const box = (blocks: unknown[], extra = {}) => ({ id: 'x', type: 'box', color: null, spoiler: false, blocks, ...extra });
const content = (...parts: unknown[]) => ({ parts });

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
    const sent = content(
      box(
        [
          text(null, { accessory: { type: 'picture', picture: picture('{user.avatar}') } }),
          { id: 'g', type: 'pictures', pictures: [picture('https://example.com/a.png')] },
        ],
        { color: 255, spoiler: true },
      ),
      { id: 'd', type: 'divider', line: true, spacing: 'large' },
      buttons(
        button({ type: 'link', url: 'https://example.com' }),
        button({ type: 'role', roleId: '12345678901234567', mode: 'toggle' }, { id: 'c' }),
        button({ type: 'message', messageId: 'cm4q1x2y30000abcd1234efgh' }, { id: 'e' }),
      ),
    );
    expect(asWelcomeContentInput(sent)).toEqual(sent as ReturnType<typeof asWelcomeContentInput>);
  });

  test('copies only what it knows', () => {
    const sent = content({ ...text('Hi'), extra: 1 });
    expect(asWelcomeContentInput({ ...sent, other: true })).toEqual({ parts: [{ id: 't', type: 'text', text: 'Hi', accessory: null }] });
  });

  test('leaves out blocks that show nothing, and refuses a message of only those', () => {
    expect(asWelcomeContentInput(content(text('  ', { id: 'u' }), text('Hi'), buttons(), box([]))).parts).toHaveLength(1);
    expect(asWelcomeContentInput(content(box([text(' ', { id: 'u' }), text('Hi')]))).parts).toEqual([box([text('Hi')])] as ReturnType<
      typeof asWelcomeContentInput
    >['parts']);
    for (const empty of [content(), content(text(' ')), content(buttons()), content(box([buttons()]))]) expect(refusal(empty)).toBe('empty');
  });

  test('refuses links that are none', () => {
    expect(refusal(content(buttons(button({ type: 'link', url: 'javascript:alert(1)' }))))).toBe('link');
    expect(refusal(content({ id: 'g', type: 'pictures', pictures: [picture('http://example.com/a.png')] }))).toBe('link');
  });

  test('refuses what Discord would not take', () => {
    expect(refusal(content(text('x'.repeat(4001))))).toBe('tooLong');
    expect(refusal(content(text('x'.repeat(2500)), text('x'.repeat(2500), { id: 'u' })))).toBe('tooLong');
    const full = button({ type: 'link', url: 'https://example.com' });
    expect(refusal(content(...Array.from({ length: 10 }, (_, index) => ({ ...buttons(full, full, full, full, full), id: `r${index}` }))))).toBe('tooMany');
    // Each box is a component of its own too
    const rows = Array.from({ length: 6 }, (_, index) => ({ ...buttons(full, full, full, full, full), id: `r${index}` }));
    expect(refusal(content(...rows))).toBeNull();
    expect(refusal(content(...rows.map((row, index) => box([row], { id: `x${index}` }))))).toBe('tooMany');
  });

  test('refuses anything else', () => {
    const others = [
      null,
      'text',
      [],
      { color: null, blocks: [text('Hi')] },
      content(box([text('Hi')], { color: 'red' })),
      content(box([text('Hi')], { color: 0x1000000 })),
      content(box([box([text('Hi')])])),
      content(text('Hi'), box([text('Hi')])),
      content(box([text('Hi')]), box([text('Hi')], { id: 'y' })),
      content({ ...text('Hi'), id: 'a:b' }),
      content({ id: 'x', type: 'html', html: '<b>' }),
      content({ id: 'g', type: 'pictures', pictures: [{ ...picture('https://example.com/a.png'), source: { upload: 'someone-elses' } }] }),
      content(buttons(button({ type: 'message', messageId: 'a:b' }))),
      content(buttons(button({ type: 'role', roleId: 'everyone', mode: 'toggle' }))),
      content(buttons(button({ type: 'link', url: 'https://example.com' }, { label: '' }))),
    ];
    for (const value of others) expect([value, refusal(value)]).toEqual([value, 'invalid']);
  });
});

describe('checkShownMessages', () => {
  const messages = [
    { id: 'posted', name: 'Rules', isPosted: true },
    { id: 'draft', name: 'Soon', isPosted: false },
  ];
  const showing = (messageId: string) => asWelcomeContentInput(content(buttons(button({ type: 'message', messageId }))));
  const without = asWelcomeContentInput(content(text('Hi')));

  test('takes a posted one', () => {
    expect(() => checkShownMessages(showing('posted'), without, messages)).not.toThrow();
  });

  test('refuses one that is not posted or not there', () => {
    for (const id of ['draft', 'gone']) expect(() => checkShownMessages(showing(id), without, messages)).toThrow(new ApiError('message'));
  });

  test('keeps one that was already shown', () => {
    for (const id of ['draft', 'gone']) expect(() => checkShownMessages(showing(id), showing(id), messages)).not.toThrow();
  });
});

describe('withButtonEmojis', () => {
  const emojis = [{ id: '123456789012345678', name: 'valor', animated: false }];
  const emojiOf = (emoji: string) => {
    const checked = withButtonEmojis(asWelcomeContentInput(content(buttons(button({ type: 'link', url: 'https://example.com' }, { emoji })))), emojis);
    const block = checked.parts[0] as { buttons: { emoji: string }[] };
    return block.buttons[0]!.emoji;
  };

  test("keeps standard emoji and writes the server's in full", () => {
    expect(emojiOf('🔥')).toBe('🔥');
    expect(emojiOf(':valor:')).toBe('<:valor:123456789012345678>');
    expect(emojiOf('<:valor:123456789012345678>')).toBe('<:valor:123456789012345678>');
  });

  test('refuses names that are none and emoji of other servers', () => {
    expect(() => emojiOf('fire')).toThrow(ApiError);
    expect(() => emojiOf('<:other:987654321098765432>')).toThrow(ApiError);
  });
});

describe('asDraftInput', () => {
  const UPLOAD = 'cm4q1x2y30000abcd1234efgh';
  const asDraft = asDraftInput(new Set([UPLOAD]));
  const gallery = (source: unknown) => content({ id: 'g', type: 'pictures', pictures: [{ ...picture(''), source }] });

  test('takes a draft with nothing in it yet', () => {
    expect(asDraft(content())).toEqual({ parts: [] });
    expect(asDraft(content(text(' ')))).toEqual({ parts: [] });
  });

  test('takes uploads the server has, and links', () => {
    for (const source of [{ upload: UPLOAD }, { url: 'https://example.com/a.png' }]) {
      const sent = gallery(source);
      expect(asDraft(sent)).toEqual(sent as ReturnType<typeof asDraft>);
    }
  });

  test('refuses other uploads, placeholders and default texts', () => {
    expect(() => asDraft(gallery({ upload: UPLOAD.replace('c', 'd') }))).toThrow(new ApiError('upload'));
    expect(() => asDraft(gallery({ url: '{user.avatar}' }))).toThrow(new ApiError('link'));
    expect(() => asDraft(content(text(null)))).toThrow(new ApiError('invalid'));
  });
});

describe('withButtonEmojis with the content there was', () => {
  test('keeps an emoji that was there before, though the server does not have it', () => {
    const sent = asWelcomeContentInput(content(buttons(button({ type: 'link', url: 'https://example.com' }, { emoji: '<:gone:12345678901234567>' }))));
    expect(withButtonEmojis(sent, [], sent)).toEqual(sent);
    expect(() => withButtonEmojis(sent, [])).toThrow(new ApiError('emoji'));
  });
});

describe('asTicketContentInput', () => {
  const take = asTicketContentInput({ slots: ['ticketAnswers', 'ticketButtons'], defaultTexts: ['opening'], hasMember: true });
  const slot = (name: string, id = name) => ({ id, type: 'slot', slot: name });
  const both = [slot('ticketAnswers'), slot('ticketButtons')];

  test("takes the bot's own parts anywhere, with or without anything else", () => {
    for (const parts of [both, [slot('ticketButtons'), text('Hi'), box([slot('ticketAnswers')])]])
      expect(take(content(...parts)).parts).toHaveLength(parts.length);
  });

  test('wants each of them once, and no others', () => {
    for (const parts of [[], [text('Hi')], [both[0]], [...both, slot('ticketButtons', 'again')], [...both, slot('ticketTypes')]]) {
      expect(() => take(content(...parts))).toThrow(new ApiError('invalid'));
    }
    expect(() => asWelcomeContentInput(content(text('Hi'), slot('ticketButtons')))).toThrow(new ApiError('invalid'));
  });

  test('takes no text only where there is a default', () => {
    const none = (id: string) => ({ id, type: 'text', text: null, accessory: null });
    expect(take(content(none('opening'), ...both)).parts).toHaveLength(3);
    expect(() => take(content(none('other'), ...both))).toThrow(new ApiError('invalid'));
  });
});
