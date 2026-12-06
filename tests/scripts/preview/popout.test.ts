import { expect, test } from 'bun:test';

import { IDS, USERS, createClient, profileOf } from '../../../src/scripts/preview/discord';
import type { Names } from '../../../src/scripts/preview/markdown';
import { profilePopout, type Profile } from '../../../src/scripts/preview/popout';

const names: Names = { users: {}, channels: {}, roles: {}, commands: {}, emojis: {}, locale: 'en-GB', timeZone: 'Europe/Berlin' };
const profile: Profile = {
  memberId: '1',
  name: 'Poke Helper',
  tag: 'Poke Helper#4987',
  bio: 'A Pokémon bot',
  roles: [
    { name: 'Poke Helper', color: '#1abc9c', managed: true },
    { name: 'Helpers', managed: false },
  ],
  canManageRoles: true,
  servers: ['Preview Server'],
};
const popout = (changes: Partial<Profile> = {}) => profilePopout({ ...profile, ...changes }, 'avatar.png', names, (name) => name.slice(0, 2));

test("an app's profile has its name with the APP tag, its tag, the Add App button and its bio", () => {
  const html = popout();
  expect(html).toContain('Poke Helper <span class="profile-app">');
  expect(html).toContain('Poke Helper<span>#4987</span>');
  expect(html).toContain('<span>Add App</span>');
  expect(html).toContain('A Pokémon bot');
  expect(html).toContain('Message @Poke Helper');
});

test('the button for the whole bio waits under it for the page to show it if the bio is cut off, and without a bio neither is there', () => {
  expect(popout()).toContain('A Pokémon bot</span></div><div class="profile-full-bio" hidden>View Full Bio</div></section>');
  expect(popout({ bio: undefined })).not.toContain('profile-bio');
  expect(popout({ bio: undefined })).not.toContain('View Full Bio');
});

test('mutual servers are counted, one in the singular', () => {
  expect(popout()).toContain('1 Mutual Server<');
  expect(popout({ servers: ['A', 'B'] })).toContain('2 Mutual Servers');
  expect(popout({ servers: [] })).not.toContain('Mutual');
});

test('someone who may hand out roles can add one and take away the ones that are not managed', () => {
  const html = popout();
  expect(html.match(/class="profile-role"/g)).toHaveLength(2);
  expect(html.match(/class="profile-role-remove"/g)).toHaveLength(1);
  expect(html).toContain('class="profile-role-add"');
  const viewer = popout({ canManageRoles: false });
  expect(viewer).not.toContain('profile-role-remove');
  expect(viewer).not.toContain('profile-role-add');
});

test("the bot's profile has its description as the bio, its role and the made-up server", async () => {
  const { guild } = createClient();
  const bot = await profileOf(guild, IDS.bot, USERS[0]!.id);
  expect(bot.bio).toStartWith('A Pokémon bot');
  expect(bot.roles).toEqual([{ name: 'Poke Helper', color: '#1abc9c', managed: true }]);
  expect(bot.canManageRoles).toBe(true);
  expect(bot.servers).toEqual([guild.name]);
  expect(profileOf(guild, USERS[1]!.id, USERS[0]!.id)).rejects.toThrow();
});
