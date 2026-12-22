import { beforeAll, describe, expect, test } from 'bun:test';

import type { LevelingMessageKind, SlotContent } from 'api/types';

import { getTranslate, initI18Next } from 'utility/i18next';
import { buildLevelingMessage, defaultLevelingContent, LEVELING_MESSAGE_KINDS, levelingMessageKey, levelingMessageOf } from 'utility/leveling/messages';
import { textOf } from 'utility/messages/slots';
import { ThemeColors } from 'utility/theme';
import { filledPlaceholders, type PlaceholderValues } from 'utility/welcome/placeholders';

beforeAll(() => initI18Next());

const base: PlaceholderValues = {
  user: { id: '111', name: 'Mira', username: 'mira', avatar: 'https://cdn.example.com/a.png', createdAt: 0, joinedAt: null, roleIds: [], level: 5 },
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
};
const levelUpWith = (line: string | null, ...rewardRoleIds: string[]): PlaceholderValues => ({
  ...base,
  levelUp: { oldLevel: 4, totalXp: 2500, missingXp: 1100, rank: 3, channelId: '55', rewardRoleIds, line },
});
const levelUp = (...rewardRoleIds: string[]) => levelUpWith(null, ...rewardRoleIds);
const place = (id: string, name: string, level: number, position: number, xp: number) => ({
  ...base,
  user: { ...base.user, id, name, level },
  place: { position, xp, totalXp: xp * 2 },
});
const winnerWith = (line: string | null, places = 5): PlaceholderValues => ({
  ...base,
  winner: {
    round: 'Every 3 days',
    xp: 1234,
    totalXp: 2468,
    roleId: '9',
    ranking: [place('111', 'Mira', 5, 1, 1234), place('222', 'Pro_f', 2, 2, 500)],
    members: 12,
    membersXp: 5000,
    line,
    places,
  },
});
const winner = winnerWith(null);

type Json = { type: number; content?: string; accent_color?: number; custom_id?: string; components?: Json[]; accessory?: Json };
const build = async (kind: LevelingMessageKind, content: SlotContent, values: PlaceholderValues) =>
  JSON.parse(
    JSON.stringify((await buildLevelingMessage(kind === 'levelUp' ? 'levelUp' : 'round-id', kind, content, values, getTranslate('en'), null)).components),
  ) as Json[];
const textsOf = (parts: Json[]): string[] => parts.flatMap((part) => [...(part.content ? [part.content] : []), ...textsOf(part.components ?? [])]);

describe('buildLevelingMessage', () => {
  test('says a level up in one box, with the rewards only if there are any', async () => {
    const [box] = await build('levelUp', defaultLevelingContent('levelUp'), levelUp());
    expect(box?.accent_color).toBe(ThemeColors.success);
    expect(textsOf([box!])).toEqual(['### Level up! 🎉\n<@111> just reached **level 5**!']);
    expect(textsOf(await build('levelUp', defaultLevelingContent('levelUp'), levelUp('7', '8')))).toEqual([
      '### Level up! 🎉\n<@111> just reached **level 5**!\nYou got the <@&7> and <@&8> roles for it.',
    ]);
  });

  test('says who won, with the ranking', async () => {
    const [box] = await build('weekly', defaultLevelingContent('weekly'), winner);
    expect(box?.accent_color).toBe(ThemeColors.warning);
    const [text] = textsOf([box!]);
    expect(text).toContain('<@111> earned the most last week with 1,234 XP');
    expect(text).toEndWith('top chatters:\n1. <@111> · 1,234 XP (level 5)\n2. <@222> · 500 XP (level 2)');
  });

  test('says the name of a round that is no calendar week or month', async () => {
    const [text] = textsOf(await build('round', defaultLevelingContent('round'), winner));
    expect(text).toStartWith('### ');
    expect(text).toContain('Every 3 days: new round, new chances!');
  });

  const say = async (kind: LevelingMessageKind, value: string, values: PlaceholderValues) =>
    textsOf(await build(kind, { parts: [textOf('a', value)] }, values))[0];

  test('writes the lines the way they were changed', async () => {
    expect(await say('weekly', '{ranking}', winnerWith('{medal} **{user.name}** {position:ordinal} {XP}/{totalXp} {server} {winner}'))).toBe(
      '🥇 **Mira** 1st 1,234/2,468 Club {winner}\n🥈 **Pro\\_f** 2nd 500/1,000 Club {winner}',
    );
    // Only as many places as it should have, while the others are still known
    expect(await say('weekly', '{ranking} {second}', winnerWith('{user}', 1))).toBe('<@111> <@222>');
    // It can't be in itself
    expect(await say('levelUp', 'Hi {level.rewards}', levelUpWith('New: {roles} ({roles.count}) at {level}{level.rewards}', '7', '8'))).toBe(
      'Hi New: <@&7> and <@&8> (2) at 5',
    );
  });

  test('knows everything about a level up and a winner', async () => {
    expect(
      await say('levelUp', '{level.old} {level} {level.next} {level.xp} {level.missingXp} {level.rank:ordinal} {level.channel} {level.roles}', levelUp('7')),
    ).toBe('4 5 6 2,500 1,100 3rd <#55> <@&7>');
    expect(await say('weekly', '{winner.name} {winner.level} {winner.xp} {winner.totalXp} {winner.role} {ranking.members} {ranking.xp}', winner)).toBe(
      'Mira 5 1,234 2,468 <@&9> 12 5,000',
    );
    // Nobody was third
    expect(await say('weekly', '{second} {second.name} {second.xp}, {third}{third.xp}.', winner)).toBe('<@222> Pro\\_f 500, .');
  });

  test('is the default message when nothing is left of a changed one', async () => {
    const onlyRewards: SlotContent = { parts: [textOf('a', '{level.rewards}')] };
    expect(await build('levelUp', onlyRewards, levelUp())).toEqual(await build('levelUp', defaultLevelingContent('levelUp'), levelUp()));
    expect(textsOf(await build('levelUp', onlyRewards, levelUp('7')))).toEqual(['You got the <@&7> role for it.']);
  });

  test('has buttons that are found again', async () => {
    const button = { id: 'b', label: 'Rules', emoji: null, color: 'primary', action: { type: 'message', messageId: 'm' } } as const;
    for (const kind of LEVELING_MESSAGE_KINDS) {
      const parts = await build(kind, { parts: [{ id: 'row', type: 'buttons', buttons: [button] }] }, kind === 'levelUp' ? levelUp() : winner);
      const customId = parts[0]?.components?.[0]?.custom_id ?? '';
      expect(customId.split(':').map(levelingMessageKey).filter(Boolean)).toEqual([kind === 'levelUp' ? 'levelUp' : 'round-id']);
    }
  });
});

test('buttons on announcements from when there were only two rounds are found too', () => {
  expect(levelingMessageKey('level-weekly')).toBe('weekly');
  expect(levelingMessageKey('level-monthly')).toBe('monthly');
  expect(levelingMessageKey('some-custom-message')).toBeNull();
});

test('levelingMessageOf gives the default message for none, and what was saved otherwise', () => {
  const content = { parts: [textOf('a', 'Hi')] };
  expect(levelingMessageOf(null, 'levelUp')).toEqual({ content: defaultLevelingContent('levelUp'), line: null, lineMany: null, places: 5 });
  expect(levelingMessageOf({ ...content, line: '{user}', places: 10 }, 'weekly')).toEqual({ content, line: '{user}', lineMany: null, places: 10 });
});

test('each message only has the placeholders it can fill', () => {
  const namesOf = (values: PlaceholderValues) => Object.keys(filledPlaceholders(values, getTranslate('en')));
  expect(namesOf(base)[0]).toBe('user');
  expect(namesOf(levelUp())).toContain('level.rewards');
  expect(namesOf(levelUp())).not.toContain('winner');
  for (const name of ['winner', 'winner.joinedAt', 'ranking', 'third.xp', 'server']) expect(namesOf(winner)).toContain(name);
  expect(namesOf(winner)).not.toContain('level');
});
