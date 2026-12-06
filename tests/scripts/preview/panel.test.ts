import { expect, test } from 'bun:test';

import { USERS, createClient, sidebarOf } from '../../../src/scripts/preview/discord';
import { userPanel } from '../../../src/scripts/preview/panel';

test('the user panel shows the member online with their name, and "Online" without a custom status', () => {
  const html = userPanel({ id: '1', name: 'Alex', bot: false, online: false }, 'alex.png');
  expect(html).toContain('<div class="user-panel-name">Alex</div>');
  expect(html).toContain('<div class="user-panel-status">Online</div>');
  expect(html).toContain('class="member-online"');
  expect(html).toContain('src="alex.png"');
});

test('a custom status takes the place of "Online"', () => {
  expect(userPanel({ id: '1', name: 'Alex', bot: false, online: true, status: 'Trading <3' }, '')).toContain('Trading &lt;3');
});

test('the microphone and headphones have a menu arrow, the settings none', () => {
  const html = userPanel({ id: '1', name: 'Alex', bot: false, online: true }, '');
  expect(html.match(/class="user-panel-button"/g)).toHaveLength(3);
  expect(html.match(/class="user-panel-menu"/g)).toHaveLength(2);
});

test('the one looking is online in the member list, whoever they are', () => {
  const { guild } = createClient();
  const offline = USERS.find((user) => !user.online)!;
  const list = sidebarOf(guild, offline.id);
  expect(list.viewerId).toBe(offline.id);
  expect(list.members.find((member) => member.id === offline.id)?.online).toBe(true);
});
