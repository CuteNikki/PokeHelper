import { expect, test } from 'bun:test';

import type { Names } from '../../../src/scripts/preview/markdown';
import { renderPage, type PreviewMessage } from '../../../src/scripts/preview/page';

const names: Names = {
  users: { '1': { name: 'Poke Helper', bot: true }, '2': { name: 'Snowphie' } },
  channels: {},
  roles: {},
  commands: {},
  emojis: {},
  locale: 'en-GB',
  timeZone: 'Europe/Berlin',
};
const text = (authorId: string, content: string, extra: Partial<PreviewMessage> = {}): PreviewMessage => ({
  body: { content },
  ephemeral: false,
  authorId,
  attachments: {},
  ...extra,
});
const render = (messages: PreviewMessage[]) => renderPage([{ frame: { scene: 's', label: 's', messages, names } }], 'dark');
const count = (html: string, part: string) => html.split(part).length - 1;

test('messages in a row by the same author are grouped under the first, like on Discord', () => {
  const html = render([text('1', 'one'), text('1', 'two'), text('2', 'three'), text('1', 'four')]);
  expect(count(html, '<div class="message grouped">')).toBe(1);
  expect(count(html, 'class="username"')).toBe(3);
});

test('a reply to a command and an ephemeral message start a group of their own', () => {
  const html = render([
    text('1', 'one'),
    text('1', 'two', { usedBy: { userId: '2', command: 'help' } }),
    text('1', 'three', { ephemeral: true, usedBy: { userId: '2', command: 'help' } }),
    text('1', 'four'),
  ]);
  expect(count(html, '<div class="message grouped">')).toBe(0);
});

test('a frame with messages in more than one channel names each channel above its messages', () => {
  const channelNames = { ...names, channels: { '10': 'general', '11': 'logs' } };
  const html = renderPage(
    [{ frame: { scene: 's', label: 's', messages: [text('2', 'hi', { channelId: '10' }), text('1', 'log', { channelId: '11' })], names: channelNames } }],
    'dark',
  );
  expect(count(html, '<div class="channel-heading">')).toBe(2);
  expect(html).toContain('</svg>logs</div>');
});

test('messages in one channel have no channel heading, and the same author in another channel starts a new group', () => {
  expect(count(render([text('1', 'one'), text('1', 'two')]), 'channel-heading">')).toBe(0);
  const html = render([text('1', 'one', { channelId: '10' }), text('1', 'two', { channelId: '11' })]);
  expect(count(html, '<div class="message grouped">')).toBe(0);
});

test('reactions show under a message with how many reacted, custom emojis by their picture', () => {
  const html = render([
    text('2', 'nice', {
      reactions: [
        { emoji: '⭐', userIds: ['1', '2'] },
        { emoji: 'PikachuDance:847129892771725392', userIds: ['2'] },
        { emoji: '👍', userIds: [] },
      ],
    }),
  ]);
  expect(count(html, '<div class="reaction">')).toBe(2);
  expect(html).toContain('<span class="reaction-count">2</span>');
  expect(html).toContain('cdn.discordapp.com/emojis/847129892771725392.png');
});

test('an edited text message says so at the end of its text, one with only components under them', () => {
  const html = render([text('2', 'aaa', { edited: true })]);
  expect(html).toContain('aaa <span class="edited-time"><span class="edited-label">(edited)</span></span></span></div>');
  expect(count(html, '<div class="edited">')).toBe(0);
  expect(count(render([{ ...text('1', ''), body: { components: [] }, edited: true }]), '<div class="edited">')).toBe(1);
});

test('a reply shows the message it replies to above it, with a bot tag before a bot name', () => {
  const html = render([text('1', 'A reply to it', { replyTo: { authorId: '1', content: 'The **message** that gets a reply' } })]);
  expect(html).toContain('<div class="message with-reply"><div class="reply">');
  expect(html).toMatch(
    /<span class="app-tag">.*<\/span><span class="reply-name"[^>]*>Poke Helper<\/span><div class="reply-text">The <strong>message<\/strong> that gets a reply<\/div>/,
  );
});

test('a message with a thread shows its card, with the count and the last message, or that there are none yet', () => {
  const html = render([text('2', 'idea', { thread: { name: 'Idea', count: 2, last: { authorId: '1', content: 'Discuss it here' } } })]);
  expect(html).toContain('<span class="thread-name">Idea</span><span class="thread-count">2 Messages ›</span>');
  expect(html).toContain('<div class="thread-text">Discuss it here</div>');
  expect(render([text('2', 'idea', { thread: { name: 'Idea', count: 0 } })])).toContain('There are no recent messages in this thread.');
});

test('a forwarded message is quoted with where it came from', () => {
  const channelNames = { ...names, channels: { '10': 'trades' } };
  const message = text('1', '', { body: {}, forward: { body: { content: 'Shiny Eevee for trade' }, attachments: {}, channelId: '10' } });
  const html = renderPage([{ frame: { scene: 's', label: 's', messages: [message], names: channelNames } }], 'dark');
  expect(html).toContain('<span>Forwarded</span></div><div class="markup"><span class="line">Shiny Eevee for trade</span></div>');
  expect(html).toMatch(/<span class="forward-where">#trades {2}• {2}\d\d:\d\d<\/span>/);
});

test('a hovered message shows the toolbar, with Edit on your own message and Reply on messages by others', () => {
  const own = render([text('2', 'mine', { hovered: 'own' })]);
  expect(own).toContain('class="message hovered"');
  expect(count(own, 'class="toolbar-button"')).toBe(7);
  expect(own).toContain('m13.96 5.46');
  const other = render([text('1', 'one'), text('1', 'theirs', { hovered: 'other' })]);
  expect(other).toContain('<div class="message grouped hovered">');
  expect(other).toContain('M2.3 7.3');
  expect(render([text('1', 'plain')])).not.toContain('class="toolbar"');
});

test('typing in a step shows the chat input under the chat', () => {
  const html = renderPage([{ frame: { scene: 's', label: 's', messages: [], names, input: { text: 'hi', channelId: 'x' } } }], 'dark');
  expect(html).toContain('<div class="chat-input-text">hi</div>');
});

test('a window of a set size has the member list beside the chat and is as tall as asked', () => {
  const list = {
    server: 'Preview Server',
    canManage: false,
    canInvite: false,
    channels: [{ id: '10', name: 'general', type: 0 }],
    members: [{ id: '1', name: 'Alex', bot: false, online: true }],
    viewerId: '1',
  };
  const frame = { scene: 's', label: 's', messages: [], names, sidebar: { list, channelId: '10', unread: [] } };
  const html = renderPage([{ frame }], 'dark', 16, 1080);
  expect(html).toContain('class="column window" style="height:1080px"');
  expect(html.indexOf('class="channel-chat"')).toBeLessThan(html.indexOf('class="members"'));
  // Without a size the window is as tall as what's in it
  expect(renderPage([{ frame }], 'dark')).not.toContain('class="column window"');
});

test('a page with a profile cuts off long bios and fits the popout in its window, others leave that out', () => {
  const list = {
    server: 'Preview Server',
    canManage: false,
    canInvite: false,
    channels: [{ id: '10', name: 'general', type: 0 }],
    members: [{ id: '1', name: 'Poke Helper', bot: true, online: true }],
    viewerId: '1',
  };
  const profile = {
    memberId: '1',
    name: 'Poke Helper',
    tag: 'Poke Helper#4987',
    app: true,
    online: true,
    bio: 'A Pokémon bot',
    roles: [],
    canManageRoles: false,
    canModerate: false,
    servers: [],
  };
  const frame = { scene: 's', label: 's', messages: [], names, sidebar: { list, channelId: '10', unread: [] } };
  const html = renderPage([{ frame: { ...frame, sidebar: { ...frame.sidebar, profile } } }], 'dark');
  expect(html).toContain("document.querySelectorAll('.profile-bio')");
  expect(html.indexOf("querySelectorAll('.profile-bio')")).toBeLessThan(html.indexOf("querySelectorAll('.profile')"));
  expect(renderPage([{ frame }], 'dark')).not.toContain("querySelectorAll('.profile-bio')");
});
