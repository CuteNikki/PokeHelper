import { beforeAll, describe, expect, test } from 'bun:test';

import { type ContainerBuilder, ComponentType } from 'discord.js';

import type { Feedback } from 'database/feedback';

import { DiscordLimits } from 'utility/discordLimits';
import { MAX_FEEDBACK_TEXT, MAX_FEEDBACK_TITLE } from 'utility/feedback/actions';
import { buildFeedbackAnswer, buildFeedbackReply, buildNewFeedback } from 'utility/feedback/messages';
import { getTranslate, initI18Next } from 'utility/i18next';
import type { ResponsePayload } from 'utility/response';

beforeAll(() => initI18Next());

const feedback = (more: Partial<Feedback> = {}): Feedback => ({
  id: 'report',
  number: 12,
  kind: 'bug',
  status: 'open',
  title: 'Wrong *level*',
  text: 'It says 11.',
  authorId: '10000000000000001',
  locale: 'en-US',
  guildId: null,
  website: false,
  waiting: true,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  ...more,
});

const textOf = (message: ResponsePayload) =>
  (message.components![0] as ContainerBuilder)
    .toJSON()
    .components.flatMap((component) => (component.type === ComponentType.TextDisplay ? [component.content] : []))
    .join('\n');

describe("the DMs about someone's report", () => {
  test('fit in a message, however much formatting has to be escaped', () => {
    const t = getTranslate('de');
    const long = feedback({ title: '*'.repeat(MAX_FEEDBACK_TITLE), text: '*'.repeat(MAX_FEEDBACK_TEXT) });
    for (const text of ['*'.repeat(MAX_FEEDBACK_TEXT), '\n_'.repeat(MAX_FEEDBACK_TEXT / 2)])
      for (const message of [buildNewFeedback({ ...long, text }, null, t), buildFeedbackReply(long, text, t), buildFeedbackAnswer(long, text, t)])
        expect(textOf(message).length).toBeLessThanOrEqual(DiscordLimits.messageTextLength);
  });

  test("show the developers someone's text as it was typed", () => {
    const text = textOf(buildNewFeedback(feedback({ text: '**Loud**\n# Title' }), null, getTranslate('en')));
    expect(text).toContain('Wrong \\*level\\*');
    expect(text).toContain('> \\*\\*Loud\\*\\*');
  });

  test('name the status by what it is about', () => {
    const t = getTranslate('en');
    expect(textOf(buildFeedbackAnswer(feedback({ status: 'done' }), null, t))).toContain('Status: **Fixed**');
    expect(textOf(buildFeedbackAnswer(feedback({ kind: 'feature', status: 'done' }), null, t))).toContain('Status: **Added**');
  });
});
