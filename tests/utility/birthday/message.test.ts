import { beforeAll, describe, expect, test } from 'bun:test';

import { asBirthdaySettings } from 'api/birthdays';

import { birthdayMessageOf, buildBirthdayContent, defaultBirthdayContent, storedBirthdayMessage } from 'utility/birthday/message';
import { getTranslate, initI18Next } from 'utility/i18next';
import { textOf } from 'utility/messages/slots';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

beforeAll(() => initI18Next());

const valuesWith = (age: number | null, line: string | null = null): PlaceholderValues => ({
  user: { id: '111', name: 'Mira', username: 'mira', avatar: 'https://cdn.example.com/a.png', createdAt: 0, joinedAt: null, roleIds: [], level: null },
  server: {
    id: '999',
    name: 'Club',
    description: null,
    icon: null,
    banner: null,
    ownerId: '222',
    createdAt: 0,
    rulesChannelId: null,
    vanityCode: null,
    boosts: 0,
    boostLevel: 0,
    channels: 1,
    roles: 1,
    emojis: 0,
    memberCount: 3,
  },
  now: 0,
  birthday: { date: new Date('2005-05-01T00:00:00Z'), age, line },
});
const written = (text: string) => ({ parts: [textOf('a', text)] });
const build = async (content = defaultBirthdayContent(), values = valuesWith(21), locale = 'en-US') =>
  JSON.stringify(
    (await buildBirthdayContent(content, values, getTranslate(locale), null)).components?.map((component) =>
      'toJSON' in component ? component.toJSON() : component,
    ),
  );

describe('buildBirthdayContent', () => {
  test('says the age only for someone who shows it', async () => {
    expect(await build()).toContain('Happy birthday, <@111>! 🎂🎈 21 today!');
    expect(await build(defaultBirthdayContent(), valuesWith(null))).not.toContain('today');
    expect(await build(defaultBirthdayContent(), valuesWith(21), 'de')).toContain('Heute 21 geworden!');
  });

  test('takes a line of its own, which can not have itself in it', async () => {
    expect(await build(written('{age.text}'), valuesWith(21, 'The {age:ordinal} one{age.text}, on {birthday}'))).toContain('The 21st one, on May 1');
  });

  test('is the default one if nothing is left of it', async () => {
    expect(await build(written('{age.text}'), valuesWith(null))).toContain('Happy birthday');
  });
});

test('keeps the message as it was stored', () => {
  const message = { content: written('Hi'), ageLine: 'x' };
  expect(birthdayMessageOf({ message: storedBirthdayMessage(message) as never })).toEqual(message);
  expect(birthdayMessageOf({ message: null })).toEqual({ content: defaultBirthdayContent(), ageLine: null });
});

describe('asBirthdaySettings', () => {
  const settings = { enabled: true, channelId: null, roleId: null, content: defaultBirthdayContent(), ageLine: null };
  test('takes what the page sends, and an empty line as the default one', () => {
    expect(asBirthdaySettings(settings)).toEqual(settings);
    expect(asBirthdaySettings({ ...settings, ageLine: ' ' }).ageLine).toBeNull();
  });
  test('refuses an empty message and a line that is too long', () => {
    expect(() => asBirthdaySettings({ ...settings, content: { parts: [] } })).toThrow();
    expect(() => asBirthdaySettings({ ...settings, ageLine: 'x'.repeat(201) })).toThrow();
  });
});
