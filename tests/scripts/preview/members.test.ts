import { expect, test } from 'bun:test';

import { USERS, createClient, sidebarOf } from '../../../src/scripts/preview/discord';
import { memberList, type Member } from '../../../src/scripts/preview/members';

const members: Member[] = [
  { id: '1', name: 'Zoe', bot: false, online: true, status: 'Out for a walk' },
  { id: '2', name: 'Poke Helper', color: '#1abc9c', bot: true, online: true, status: 'Ready when you are' },
  { id: '3', name: 'Ann', bot: false, online: false, status: 'Not shown while offline' },
];

const html = memberList(members, (member) => `avatar-${member.id}.png`);

test('the member list puts online members first, each group by name, with how many are in it', () => {
  expect(html.indexOf('Online — 2')).toBeLessThan(html.indexOf('Poke Helper'));
  expect(html.indexOf('Poke Helper')).toBeLessThan(html.indexOf('Zoe'));
  expect(html.indexOf('Zoe')).toBeLessThan(html.indexOf('Offline — 1'));
  expect(html.indexOf('Offline — 1')).toBeLessThan(html.indexOf('Ann'));
});

test('online members have the status dot and their custom status, offline ones are faded without either', () => {
  expect(html.match(/class="member-online"/g)).toHaveLength(2);
  expect(html).toContain('Out for a walk');
  expect(html).not.toContain('Not shown while offline');
  expect(html).toContain('<div class="member offline">');
});

test('apps have the APP tag and names their role color', () => {
  expect(html.match(/class="member-tag"/g)).toHaveLength(1);
  expect(html).toContain('<span class="member-name" style="color:#1abc9c">Poke Helper</span>');
  expect(html).toContain('src="avatar-3.png"');
});

test('a group without anyone in it is left out', () => {
  expect(memberList([members[0]!], () => '')).not.toContain('Offline');
});

test('the made-up server lists the bot and every member', () => {
  const { guild } = createClient();
  const list = sidebarOf(guild, USERS[0]!.id).members;
  expect(list).toHaveLength(USERS.length + 1);
  expect(list[0]).toMatchObject({ name: 'Poke Helper', bot: true, online: true });
});

test('the member whose profile is open is selected', () => {
  const selected = memberList(members, () => '', '2');
  expect(selected.match(/ selected"/g)).toHaveLength(1);
  expect(selected).toMatch(/<div class="member selected">.*?Poke Helper/);
});
