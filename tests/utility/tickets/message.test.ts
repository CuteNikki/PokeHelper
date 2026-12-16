import { beforeAll, describe, expect, test } from 'bun:test';

import { type APIComponentInContainer, type APIContainerComponent, Collection, ComponentType, type GuildMember } from 'discord.js';

import { getTranslate, initI18Next } from 'utility/i18next';
import { MAX_ANSWER_LENGTH, buildTicketOpeningMessage } from 'utility/tickets/message';

beforeAll(() => initI18Next());

const STAFF = '30000000000000003';
const roles = new Collection([[STAFF, { id: STAFF, position: 1 }]]);
const member = {
  id: '1',
  partial: false,
  displayName: 'Red',
  user: { username: 'red', createdTimestamp: 0 },
  joinedTimestamp: 0,
  roles: { cache: new Collection() },
  displayAvatarURL: () => 'https://example.com/red.png',
  guild: {
    id: '2',
    name: 'Kanto',
    roles: { cache: roles },
    channels: { cache: new Collection() },
    emojis: { cache: new Collection() },
    iconURL: () => null,
    bannerURL: () => null,
  },
} as unknown as GuildMember;
const type = { id: 'type', name: 'Support', message: null, staffRoleIds: [STAFF, 'gone'], pingStaff: true };

async function build(answers: { question: string; answer: string }[], changes: Partial<typeof type> | { message: object } = {}) {
  const payload = await buildTicketOpeningMessage(member, { ...type, ...changes }, 7, answers, getTranslate('en'));
  const parts = payload.components!.map((component) => (component as { toJSON(): APIContainerComponent | APIComponentInContainer }).toJSON());
  const inside = parts.flatMap((part) => (part.type === ComponentType.Container ? part.components : [part]));
  const texts = inside.flatMap((part) => (part.type === ComponentType.TextDisplay ? [part.content] : []));
  return { payload, types: inside.map((part) => part.type), texts };
}

describe('buildTicketOpeningMessage', () => {
  const { TextDisplay, Separator, ActionRow } = ComponentType;

  test('has the answers and a divider above them only with questions', async () => {
    expect((await build([])).types).toEqual([TextDisplay, TextDisplay, Separator, TextDisplay, ActionRow]);
    const { types, texts } = await build([{ question: 'Who?', answer: 'Me' }]);
    expect(types).toEqual([TextDisplay, TextDisplay, Separator, TextDisplay, Separator, TextDisplay, ActionRow]);
    expect([texts[0], texts[2], texts[3]]).toEqual([`<@1> <@&${STAFF}>`, '**Who?**\n> Me', '-# Ticket #7 · Support']);
  });

  test('pings whoever opened it, and the staff only if the type does', async () => {
    expect((await build([])).payload.allowedMentions).toEqual({ users: ['1'], roles: [STAFF] });
    expect((await build([], { pingStaff: false })).payload.allowedMentions).toEqual({ users: ['1'], roles: [] });
  });

  test('always has the buttons and fits, however little is in it or much was answered', async () => {
    expect((await build([], { message: { parts: [] } })).types).toEqual([ActionRow]);
    const answers = Array.from({ length: 5 }, () => ({ question: 'q'.repeat(45), answer: '\n'.repeat(MAX_ANSWER_LENGTH - 1) + 'a' }));
    const { texts, types } = await build(answers);
    expect(texts.join('').length).toBeLessThanOrEqual(4000);
    expect(types.at(-1)).toBe(ActionRow);
  });
});
