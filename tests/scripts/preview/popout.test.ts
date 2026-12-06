import { expect, spyOn, test } from 'bun:test';

import { IDS, USERS, createClient, profileOf } from '../../../src/scripts/preview/discord';
import type { Names } from '../../../src/scripts/preview/markdown';
import { profilePopout, type Profile } from '../../../src/scripts/preview/popout';

const names: Names = { users: {}, channels: {}, roles: {}, commands: {}, emojis: {}, locale: 'en-GB', timeZone: 'Europe/Berlin' };
const profile: Profile = {
  memberId: '1',
  name: 'Poke Helper',
  tag: 'Poke Helper#4987',
  app: true,
  online: true,
  bio: 'A Pokémon bot',
  roles: [
    { name: 'Poke Helper', color: '#1abc9c', managed: true },
    { name: 'Helpers', managed: false },
  ],
  canManageRoles: true,
  canModerate: true,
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
  expect(profileOf(guild, USERS[0]!.id, USERS[0]!.id)).rejects.toThrow();
});

test("a member's profile has their username, whether they're online and who may moderate them, without fetching anything", async () => {
  const fetching = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }));
  const { guild } = createClient();
  const [owner, member, offline] = USERS as [(typeof USERS)[number], (typeof USERS)[number], (typeof USERS)[number]];
  expect(await profileOf(guild, offline.id, owner.id)).toMatchObject({
    name: offline.name,
    tag: offline.name.toLowerCase(),
    app: false,
    online: false,
    canModerate: true,
    bannerColor: undefined,
  });
  expect(await profileOf(guild, offline.id, member.id)).toMatchObject({ canModerate: false, canManageRoles: false });
  fetching.mockRestore();
});

const member = (changes: Partial<Profile> = {}) =>
  popout({ name: 'Robin', tag: 'robin', app: false, online: false, bio: undefined, roles: [], bannerColor: '#747c8c', ...changes });

test("a member's profile has no APP tag or Add App button, their banner color, the offline ring and a button to add them as a friend", () => {
  const html = member();
  expect(html).not.toContain('profile-app');
  expect(html).not.toContain('Add App');
  expect(html).toContain('<div class="profile-banner" style="background-color:#747c8c">');
  expect(html).toContain('<rect class="member-offline" x="60" y="60" width="16" height="16" mask="url(#mask-status-offline)"/>');
  expect(html.match(/class="profile-banner-button"/g)).toHaveLength(3);
  expect(member({ canModerate: false }).match(/class="profile-banner-button"/g)).toHaveLength(2);
  // Apps have only More, even for those who may moderate
  expect(popout().match(/class="profile-banner-button"/g)).toHaveLength(1);
});

test('without roles, someone who may hand them out sees only the labelled button to add one, others no roles at all', () => {
  expect(member()).toContain('<div class="profile-roles"><div class="profile-role-add labelled">');
  expect(member()).not.toContain('profile-heading');
  expect(member({ canManageRoles: false })).not.toContain('profile-roles');
});
