import { expect, test } from 'bun:test';

import { ChannelType } from 'discord.js';

import { USERS, createClient, sidebarOf } from '../../../src/scripts/preview/discord';
import { acronym, channelHeader, sidebar, titleBar, type Sidebar } from '../../../src/scripts/preview/sidebar';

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
  server: 'Preview Server',
  canManage: false,
  canInvite: true,
  channels: [
    { id: 'c', name: 'Text Channels', type: ChannelType.GuildCategory },
    { id: '1', name: 'general', type: ChannelType.GuildText },
    { id: '2', name: 'logs', type: ChannelType.GuildText },
    { id: '3', name: 'General', type: ChannelType.GuildVoice },
  ],
  members: [],
  viewerId: '',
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

test('the server name heads the list, with the invite button only for members who may invite', () => {
  expect(sidebar(list, '1', [])).toContain('<span class="sidebar-server-name">Preview Server</span>');
  expect(count(sidebar(list, '1', []), 'class="header-button"')).toBe(1);
  expect(count(sidebar({ ...list, canInvite: false }, '1', []), 'class="header-button"')).toBe(0);
});

test('the bar over the chat names the channel with its icon and searches the server', () => {
  const html = channelHeader(list, '3');
  expect(html).toContain('<span>General</span>');
  expect(html).toContain('M12 3a1 1 0 0 0-1-1');
  expect(html).toContain('<span>Search Preview Server</span>');
  expect(count(html, 'class="header-button')).toBe(4);
  // The member list is open beside the chat, so its button is lit
  expect(count(html, 'class="header-button selected"')).toBe(1);
});

test('a server without an icon shows its initials in the server list, like Discord makes them', () => {
  expect(acronym('Preview Server')).toBe('PS');
  expect(acronym("Nikki's Cozy Corner")).toBe('NCC');
  expect(sidebar(list, '1', [])).toContain(
    '<span class="server-pill"></span><div class="server-icon selected"><span class="server-acronym" style="font-size:14px">PS</span>',
  );
});

test('the title bar names the server in the middle, with its initials as it has no icon, and has the inbox and help', () => {
  const html = titleBar('Preview Server');
  expect(html).toContain('<div class="title-bar-icon" style="font-size:8px">PS</div><span>Preview Server</span>');
  expect(count(html, 'class="title-bar-button"')).toBe(2);
});
