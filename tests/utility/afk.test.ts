import { beforeAll, expect, test } from 'bun:test';
import type { APIContainerComponent, APITextDisplayComponent } from 'discord.js';

import type { AfkMention } from 'database/afk';

import { buildAfkNotice, buildMentionList, MAX_AFK_REASON_LENGTH } from 'utility/afk';
import { getTranslate, initI18Next } from 'utility/i18next';
import type { ResponsePayload } from 'utility/response';

beforeAll(() => initI18Next());

/** All text of a built message. */
function textOf(payload: ResponsePayload) {
  const container = (payload.components?.[0] as { toJSON(): APIContainerComponent }).toJSON();
  return container.components
    .filter((part): part is APITextDisplayComponent => 'content' in part)
    .map((part) => part.content)
    .join('\n');
}

const since = new Date('2026-12-04T12:00:00Z');

test('the notice names everyone mentioned who is away, with why if they said, and pings nobody', () => {
  const notice = buildAfkNotice(
    [
      ['1', { since, reason: 'At work' }],
      ['2', { since, reason: null }],
    ],
    getTranslate('en'),
  );
  const text = textOf(notice);
  expect(text).toContain('<@1> is away: **At work**');
  expect(text).toContain('<@2> is away ·');
  expect(text.split('\n')).toHaveLength(2);
  expect(notice.allowedMentions).toEqual({ parse: [] });
});

test('a reason longer than the limit is cut', () => {
  const text = textOf(buildAfkNotice([['1', { since, reason: 'a'.repeat(300) }]], getTranslate('en')));
  expect(text).toContain(`${'a'.repeat(MAX_AFK_REASON_LENGTH - 1)}…`);
  expect(text).not.toContain('a'.repeat(MAX_AFK_REASON_LENGTH));
});

test('the list of mentions links to each message, and counts them', () => {
  const mention = (id: string): AfkMention => ({ id, userId: '1', authorId: '9', guildId: '5', channelId: '6', messageId: id, createdAt: since });
  const text = textOf(buildMentionList([mention('7'), mention('8')], getTranslate('en')));
  expect(text).toContain('Mentioned 2 times');
  expect(text).toContain('https://discord.com/channels/5/6/7');
  expect(text).toContain('https://discord.com/channels/5/6/8');
});
