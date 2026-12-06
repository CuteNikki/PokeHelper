import { expect, test } from 'bun:test';

import { ChannelType } from 'discord.js';

import { USERS, createClient, sidebarOf } from '../../../src/scripts/preview/discord';
import { sidebar, type Sidebar } from '../../../src/scripts/preview/sidebar';

test('the channel list has each category followed by its channels, voice channels last', () => {
  const { guild } = createClient();
  const { channels } = sidebarOf(guild, USERS[1]!.id);
  expect(channels.map((channel) => channel.name)).toEqual([
    'Text Channels',
    'general',
    'giveaways',
    'counting',
    'starboard',
    'Staff',
    'logs',
    'Voice Channels',
    'General',
  ]);
});

test('only members who may manage channels get the buttons for it', () => {
  const { guild } = createClient();
  // The first member owns the server, the others have no roles
  expect(sidebarOf(guild, USERS[0]!.id).canManage).toBe(true);
  expect(sidebarOf(guild, USERS[1]!.id)).toMatchObject({ canManage: false, canInvite: true });
});

const list: Sidebar = {
  canManage: false,
  canInvite: true,
  channels: [
    { id: 'c', name: 'Text Channels', type: ChannelType.GuildCategory },
    { id: '1', name: 'general', type: ChannelType.GuildText },
    { id: '2', name: 'logs', type: ChannelType.GuildText },
    { id: '3', name: 'General', type: ChannelType.GuildVoice },
  ],
};
const count = (html: string, text: string) => html.split(text).length - 1;

test('the channel being looked at is highlighted with its buttons, and others with new messages are unread', () => {
  const html = sidebar(list, '1', ['2']);
  expect(html).toContain('<div class="sidebar-channel selected">');
  expect(html).toContain('<div class="sidebar-channel unread"><span class="sidebar-unread"></span>');
  expect(count(html, 'class="sidebar-actions"')).toBe(1);
});

test('without the permission to manage channels there is no plus on categories and no gear', () => {
  const plain = sidebar(list, '1', []);
  const managing = sidebar({ ...list, canManage: true }, '1', []);
  expect(count(plain, 'class="sidebar-action"')).toBe(1);
  expect(count(managing, 'class="sidebar-action"')).toBe(3);
});
