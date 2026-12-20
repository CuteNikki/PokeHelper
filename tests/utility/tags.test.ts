import { describe, expect, test } from 'bun:test';

import type { MessageContent } from '../../src/utility/messages/content';
import { asTagName, matchingTags, MAX_TAG_LENGTH, tagTextOf, textContent, withTagText } from '../../src/utility/tags';

describe('asTagName', () => {
  test('keeps a name lowercase, without spaces around it, and spaces in between as -', () => {
    expect(asTagName('  How To  join ')).toBe('how-to-join');
  });

  test('takes letters of any language, numbers, - and _', () => {
    expect(asTagName('regeln_für-2026')).toBe('regeln_für-2026');
  });

  test("refuses what a command option couldn't be", () => {
    expect(asTagName('')).toBeNull();
    expect(asTagName('rules!')).toBeNull();
    expect(asTagName('a'.repeat(MAX_TAG_LENGTH + 1))).toBeNull();
    expect(asTagName('a'.repeat(MAX_TAG_LENGTH))).toBe('a'.repeat(MAX_TAG_LENGTH));
  });
});

test('matchingTags suggests the ones starting with what is typed first', () => {
  expect(matchingTags(['faq', 'join', 'rules', 'server-rules'], ' Rul')).toEqual(['rules', 'server-rules']);
  expect(matchingTags(['faq', 'join'], '')).toEqual(['faq', 'join']);
});

describe('the text of a tag', () => {
  test('can be changed in Discord while it is only a text, in its box or not', () => {
    const boxed = textContent('Be kind');
    expect(tagTextOf(boxed)).toBe('Be kind');
    const changed = withTagText(boxed, 'Be nice');
    expect(tagTextOf(changed)).toBe('Be nice');
    expect(changed.parts[0]?.id).toBe(boxed.parts[0]?.id);

    const bare: MessageContent = { parts: [{ id: 'a', type: 'text', text: 'Hi', accessory: null }] };
    expect(tagTextOf(withTagText(bare, 'Hello'))).toBe('Hello');
  });

  test('is none once the dashboard made it more than a text', () => {
    const more: MessageContent = {
      parts: [
        { id: 'a', type: 'text', text: 'Hi', accessory: null },
        { id: 'b', type: 'divider', line: true, spacing: 'small' },
      ],
    };
    expect(tagTextOf(more)).toBeNull();
    expect(tagTextOf({ parts: [] })).toBeNull();
  });
});
