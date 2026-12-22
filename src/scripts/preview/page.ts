import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { APIModalInteractionResponseCallbackData } from 'discord.js';

import { messageComponents, messageText, type Attachments, type MessageBody } from './components';
import { emojiImage, escapeHtml, inline, type Names } from './markdown';
import { chatInput, type TypedOption } from './input';
import { form } from './modal';
import { MEMBER_MASKS, defaultAvatar, memberList, type Member } from './members';
import { userPanel } from './panel';
import { profilePopout, type Profile } from './popout';
import { acronym, channelHeader, sidebar, titleBar, type Sidebar } from './sidebar';

export type { Sidebar } from './sidebar';

/** What a preview step left on screen, from run.ts, which page.ts draws. */
export interface Frame {
  scene: string;
  /** What the step did, like `/giveaway list` or `Manage`. */
  label: string;
  messages: PreviewMessage[];
  names: Names;
  /**
   * What a member is typing in the chat input, and in which channel, with the commands that match after a slash, or the
   * command's option they're filling in with what the bot suggests for it.
   */
  input?: { text: string; channelId: string; commands?: { name: string; description: string }[]; option?: TypedOption };
  /**
   * The server's channel list as the member sees it, drawn beside the chat for scenes that ask for it, with the channel they're
   * in and those with messages they haven't seen, and a member's profile when one is popped out of the member list.
   */
  sidebar?: { list: Sidebar; channelId: string; unread: string[]; profile?: Profile };
}

export interface PreviewMessage {
  body: MessageBody;
  ephemeral: boolean;
  /** The bot's or a member's ID, who sent it. */
  authorId: string;
  /** For one posted by a webhook, which shows a member's name and picture, but as an app. */
  webhookId?: string;
  /** For a reply to a command: who used which, shown above it. */
  usedBy?: { userId: string; command: string };
  attachments: Attachments;
  /** Edited after it was sent, like after pressing one of its buttons. */
  edited?: boolean;
  /** A form the bot opened, drawn over the chat instead of as a message. */
  modal?: APIModalInteractionResponseCallbackData;
  /** For a form opened from a button or select: the message that was on, which sending the form can update. */
  modalFrom?: string;
  /** The channel it's in, when not the one the commands are used in. */
  channelId?: string;
  /** The reactions on it, each emoji with who reacted, in the order they were added. */
  reactions?: { emoji: string; userIds: string[] }[];
  /** The message it replies to: who wrote it and its text. */
  replyTo?: { authorId: string; content: string };
  /** The thread started from it: its name, how many messages it has and the last one. */
  thread?: { name: string; count: number; last?: { authorId: string; content: string } };
  /** The message it forwards, from another channel or this one. */
  forward?: { body: MessageBody; attachments: Attachments; channelId: string };
  /** The mouse is over it, so it shows the toolbar: with Edit when the one looking wrote it, Reply when someone else did. */
  hovered?: 'own' | 'other';
  /** The custom ID of its select that's open, showing its choices. */
  openSelect?: string;
}

export type Theme = 'dark' | 'light';

/** gg sans, Discord's font, if it was put in fonts/discord. It isn't in the repository. Without it, Noto Sans or the system's font. */
const FONT_DIR = join(process.cwd(), 'fonts', 'discord');
const FONTS: [file: string, family: string, weight: number, italic: boolean][] = [
  ['gg-sans-normal', 'gg sans', 400, false],
  ['gg-sans-normal-italic', 'gg sans', 400, true],
  ['gg-sans-medium', 'gg sans', 500, false],
  ['gg-sans-medium-italic', 'gg sans', 500, true],
  ['gg-sans-semibold', 'gg sans', 600, false],
  ['gg-sans-semibold-italic', 'gg sans', 600, true],
  ['gg-sans-bold', 'gg sans', 700, false],
  ['gg-sans-bold-italic', 'gg sans', 700, true],
  ['gg-sans-mono-normal', 'gg mono', 400, false],
  ['gg-sans-mono-bold', 'gg mono', 700, false],
];

export const hasDiscordFont = () => existsSync(join(FONT_DIR, 'gg-sans-normal.woff2'));

function fontFaces(): string {
  return FONTS.filter(([file]) => existsSync(join(FONT_DIR, `${file}.woff2`)))
    .map(
      ([file, family, weight, italic]) =>
        `@font-face{font-family:'${family}';font-weight:${weight};font-style:${italic ? 'italic' : 'normal'};src:url('file://${join(FONT_DIR, `${file}.woff2`)}') format('woff2')}`,
    )
    .join('\n');
}

const CHECK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" fill-rule="evenodd" d="M19.06 6.94a1.5 1.5 0 0 1 0 2.12l-8 8a1.5 1.5 0 0 1-2.12 0l-4-4a1.5 1.5 0 0 1 2.12-2.12L10 13.88l6.94-6.94a1.5 1.5 0 0 1 2.12 0Z" clip-rule="evenodd"/></svg>';
/** The icon in front of a command in the line above its reply. */
const APPS =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2.06 7.61c-.25.95.31 1.92 1.26 2.18l4.3 1.15c.94.25 1.91-.31 2.17-1.26l1.15-4.3c.25-.94-.31-1.91-1.26-2.17l-4.3-1.15c-.94-.25-1.91.31-2.17 1.26l-1.15 4.3ZM12.98 7.87a2 2 0 0 0 1.75 2.95H20a2 2 0 0 0 1.76-2.95l-2.63-4.83a2 2 0 0 0-3.51 0l-2.63 4.83ZM5.86 13.27a.89.89 0 0 1 1.28 0l.75.77a.9.9 0 0 0 .54.26l1.06.12c.5.06.85.52.8 1.02l-.13 1.08c-.02.2.03.42.14.6l.56.92c.27.43.14 1-.28 1.26l-.9.58a.92.92 0 0 0-.37.48l-.36 1.02a.9.9 0 0 1-1.15.57l-1-.36a.89.89 0 0 0-.6 0l-1 .36a.9.9 0 0 1-1.15-.57l-.36-1.02a.92.92 0 0 0-.37-.48l-.9-.58a.93.93 0 0 1-.28-1.26l.56-.93c.11-.17.16-.38.14-.59l-.12-1.08c-.06-.5.3-.96.8-1.02l1.05-.12a.9.9 0 0 0 .54-.26l.75-.77ZM18.52 13.71a1.1 1.1 0 0 0-2.04 0l-.46 1.24c-.19.5-.57.88-1.07 1.07l-1.24.46a1.1 1.1 0 0 0 0 2.04l1.24.46c.5.19.88.57 1.07 1.07l.46 1.24c.35.95 1.7.95 2.04 0l.46-1.24c.19-.5.57-.88 1.07-1.07l1.24-.46a1.1 1.1 0 0 0 0-2.04l-1.24-.46a1.8 1.8 0 0 1-1.07-1.07l-.46-1.24Z"/></svg>';
const EYE =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.56 11.77c.2-.1.44.02.44.23a4 4 0 1 1-4-4c.21 0 .33.25.23.44a2.5 2.5 0 0 0 3.32 3.32Z"/><path fill="currentColor" fill-rule="evenodd" d="M22.89 11.7c.07.2.07.4 0 .6C22.27 13.9 19.1 21 12 21c-7.11 0-10.27-7.11-10.89-8.7a.83.83 0 0 1 0-.6C1.73 10.1 4.9 3 12 3c7.11 0 10.27 7.11 10.89 8.7Zm-4.5-3.62A15.11 15.11 0 0 1 20.85 12c-.38.88-1.18 2.47-2.46 3.92C16.87 17.62 14.8 19 12 19c-2.8 0-4.87-1.38-6.39-3.08A15.11 15.11 0 0 1 3.15 12c.38-.88 1.18-2.47 2.46-3.92C7.13 6.38 9.2 5 12 5c2.8 0 4.87 1.38 6.39 3.08Z" clip-rule="evenodd"/></svg>';

/** Discord's default avatars, one of six by ID, for members without a picture. */

/** The bot's avatar, the icon from art/out if it was rendered there, else Discord's default. */
function botAvatar(id: string): string {
  const path = join(process.cwd(), 'art', 'out', 'standard', 'icon.png');
  return existsSync(path) ? `data:image/png;base64,${readFileSync(path).toString('base64')}` : defaultAvatar(id);
}

/** The avatar of someone in the chat. */
const avatarOf = (id: string, names: Names) => names.users[id]?.avatar ?? (names.users[id]?.bot ? botAvatar(id) : defaultAvatar(id));

/** The bot's banner from art/out, if it was rendered there. */
function botBanner(): string | undefined {
  const path = join(process.cwd(), 'art', 'out', 'standard', 'banner.png');
  return existsSync(path) ? `data:image/png;base64,${readFileSync(path).toString('base64')}` : undefined;
}

/**
 * Like Discord, a bio is cut off when its 3 lines don't hold all of it, or when they're taller than 57.75px, like with big
 * emoji, and then shows the button for the whole bio.
 */
const TRUNCATE_BIOS = `for (const bio of document.querySelectorAll('.profile-bio')) { const tall = bio.getBoundingClientRect().height > 57.75; if (tall || bio.scrollHeight - bio.clientHeight > 1) { bio.classList.add('truncated'); bio.classList.toggle('tall', tall); bio.nextElementSibling.hidden = false; } }`;

/**
 * Bios are cut off first, then a popout taller than the window it's in makes the window taller, as Discord's window would
 * have room for it: run once the fonts are in, before the picture is taken.
 */
const FIT_POPOUTS = `<script>document.fonts.ready.then(() => { ${TRUNCATE_BIOS} for (const popout of document.querySelectorAll('.profile')) { const column = popout.closest('.column'); const needed = popout.getBoundingClientRect().bottom + 8 - column.getBoundingClientRect().top; if (column.getBoundingClientRect().height < needed) { column.classList.add('window'); column.style.height = needed + 'px'; } } });</script>`;

/**
 * Whether Discord groups a message under the one before it, without its avatar and name: by the same author, sent right
 * after, and neither a reply to a command nor one only its author sees.
 */
const isGrouped = (value: PreviewMessage, previous: PreviewMessage | undefined) =>
  previous !== undefined &&
  previous.authorId === value.authorId &&
  previous.channelId === value.channelId &&
  !previous.webhookId === !value.webhookId &&
  !value.replyTo &&
  !value.usedBy &&
  !value.ephemeral &&
  !previous.ephemeral;

/**
 * The messages of a step, with the channel's name above each run of them when they're in more than one, like a log entry
 * and the reply that caused it. Not like Discord shows it, which is one channel at a time.
 */
const CHANNEL_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10.99 3.16A1 1 0 1 0 9 2.84L8.15 8H4a1 1 0 0 0 0 2h3.82l-.67 4H3a1 1 0 1 0 0 2h3.82l-.8 4.84a1 1 0 0 0 1.97.32L8.85 16h4.97l-.8 4.84a1 1 0 0 0 1.97.32l.86-5.16H20a1 1 0 1 0 0-2h-3.82l.67-4H21a1 1 0 1 0 0-2h-3.82l.8-4.84a1 1 0 1 0-1.97-.32L15.15 8h-4.97l.8-4.84ZM14.15 14l.67-4H9.85l-.67 4h4.97Z" clip-rule="evenodd"/></svg>';

function chatOf(messages: PreviewMessage[], names: Names, time: string): string {
  const channels = new Set(messages.map((value) => value.channelId));
  return messages
    .map((value, i) => {
      const previous = messages[i - 1];
      const heading =
        channels.size > 1 && (i === 0 || previous?.channelId !== value.channelId)
          ? `<div class="channel-heading">${CHANNEL_ICON}${escapeHtml(names.channels[value.channelId ?? ''] ?? 'general')}</div>`
          : '';
      return heading + message(value, names, time, isGrouped(value, previous));
    })
    .join('');
}

const EDITED_INLINE = ' <span class="edited-time"><span class="edited-label">(edited)</span></span>';

/** A message's text with "(edited)" after its last line, or under it when that is a block like a code block. */
function withEdited(text: string): string {
  const end = '</span></div>';
  return text.endsWith(end) ? `${text.slice(0, -end.length)}${EDITED_INLINE}${end}` : text.replace(/<\/div>$/, `${EDITED_INLINE}</div>`);
}

const FORWARD_ICON =
  '<svg class="forward-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.7 7.3a1 1 0 0 1 0 1.4l-5 5a1 1 0 0 1-1.4-1.4L18.58 9H13a7 7 0 0 0-7 7v4a1 1 0 1 1-2 0v-4a9 9 0 0 1 9-9h5.59l-3.3-3.3a1 1 0 0 1 1.42-1.4l5 5Z"/></svg>';
const FORWARD_CHEVRON =
  '<svg class="forward-chevron" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.3 5.3a1 1 0 0 0 0 1.4l5.29 5.3-5.3 5.3a1 1 0 1 0 1.42 1.4l6-6a1 1 0 0 0 0-1.4l-6-6a1 1 0 0 0-1.42 0Z"/></svg>';

/** A forwarded message, quoted with where it came from and when. */
function forwarded(value: PreviewMessage, names: Names, time: string): string {
  if (!value.forward) return '';
  const { body, attachments, channelId } = value.forward;
  const where = `#${names.channels[channelId] ?? 'general'}  •  ${time}`;
  const inner = `${messageText(body, names)}<div class="accessories">${messageComponents(body, names, attachments)}</div>`;
  return `<div class="forward"><div class="forward-quote"></div><div class="forward-content"><div class="forward-header">${FORWARD_ICON}<span>Forwarded</span></div>${inner}<div class="forward-footer"><span class="forward-where">${escapeHtml(where)}</span>${FORWARD_CHEVRON}</div></div></div>`;
}

/** The card of the thread started from a message: its name and message count, then its last message. */
function thread(value: PreviewMessage, names: Names): string {
  if (!value.thread) return '';
  const { name, count, last } = value.thread;
  const top = `<div class="thread-top"><span class="thread-name">${escapeHtml(name)}</span><span class="thread-count">${count} ${count === 1 ? 'Message' : 'Messages'} ›</span></div>`;
  let bottom = '<div class="thread-empty">There are no recent messages in this thread.</div>';
  if (last) {
    const author = names.users[last.authorId];
    const color = author?.color ? ` style="--name-color:${author.color}"` : '';
    const avatar = avatarOf(last.authorId, names);
    const tag = author?.bot ? `<span class="app-tag">${CHECK}<span>App</span></span>` : '';
    bottom = `<div class="thread-last"><img class="thread-avatar" src="${avatar}" alt="">${tag}<span class="thread-author"${color}>${escapeHtml(author?.name ?? 'someone')}</span><div class="thread-text">${inline(last.content, names)}</div></div><span class="thread-time">just now</span>`;
  }
  return `<div class="thread">${top}<div class="thread-bottom">${bottom}</div></div>`;
}

/** The reactions under a message, each emoji with how many reacted with it. */
function reactions(value: PreviewMessage, names: Names): string {
  const shown = (value.reactions ?? []).filter((reaction) => reaction.userIds.length > 0);
  if (!shown.length) return '';
  const each = shown.map(
    (reaction) => `<div class="reaction">${emojiImage(reaction.emoji, names)}<span class="reaction-count">${reaction.userIds.length}</span></div>`,
  );
  return `<div class="reactions">${each.join('')}</div>`;
}

const ADD_REACTION =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 23a11 11 0 1 0 0-22 11 11 0 0 0 0 22ZM6.5 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-9.8 1.17a1 1 0 0 1 1.39.27 3.5 3.5 0 0 0 5.82 0 1 1 0 0 1 1.66 1.12 5.5 5.5 0 0 1-9.14 0 1 1 0 0 1 .27-1.4Z" clip-rule="evenodd"/></svg>';
const REPLY =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2.3 7.3a1 1 0 0 0 0 1.4l5 5a1 1 0 0 0 1.4-1.4L5.42 9H11a7 7 0 0 1 7 7v4a1 1 0 1 0 2 0v-4a9 9 0 0 0-9-9H5.41l3.3-3.3a1 1 0 0 0-1.42-1.4l-5 5Z"/></svg>';
const EDIT =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m13.96 5.46 4.58 4.58a1 1 0 0 0 1.42 0l1.38-1.38a2 2 0 0 0 0-2.82l-3.18-3.18a2 2 0 0 0-2.82 0l-1.38 1.38a1 1 0 0 0 0 1.42ZM2.11 20.16l.73-4.22a3 3 0 0 1 .83-1.61l7.87-7.87a1 1 0 0 1 1.42 0l4.58 4.58a1 1 0 0 1 0 1.42l-7.87 7.87a3 3 0 0 1-1.6.83l-4.23.73a1.5 1.5 0 0 1-1.73-1.73Z"/></svg>';
const FORWARD =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.7 7.3a1 1 0 0 1 0 1.4l-5 5a1 1 0 0 1-1.4-1.4L18.58 9H13a7 7 0 0 0-7 7v4a1 1 0 1 1-2 0v-4a9 9 0 0 1 9-9h5.59l-3.3-3.3a1 1 0 0 1 1.42-1.4l5 5Z"/></svg>';
const MORE =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M4 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z" clip-rule="evenodd"/></svg>';

/** What Discord says under a message only its reader sees, in German. Not checked against Discord's German yet. */
const EPHEMERAL_GERMAN = ['Nur du kannst das sehen', 'Nachricht verwerfen'];

/** The emojis the toolbar offers first, the ones the one looking used most. */
const RECENT_EMOJIS = ['👍', '❤️', '😂'];

/** What hovering a message shows above its right end: quick reactions, then reply or edit, forward and more. */
function toolbar(value: PreviewMessage, names: Names): string {
  if (!value.hovered) return '';
  const button = (content: string) => `<div class="toolbar-button">${content}</div>`;
  const emojis = RECENT_EMOJIS.map((emoji) => button(emojiImage(emoji, names)));
  const actions = [ADD_REACTION, value.hovered === 'own' ? EDIT : REPLY, FORWARD, MORE].map(button);
  return `<div class="toolbar">${emojis.join('')}<div class="toolbar-separator"></div>${actions.join('')}</div>`;
}

function message(value: PreviewMessage, names: Names, time: string, grouped = false): string {
  const author = names.users[value.authorId];
  const isBot = author?.bot ?? false;
  const avatar = avatarOf(value.authorId, names);
  const color = author?.color && !value.webhookId ? ` style="--name-color:${author.color}"` : '';
  let reply = '';
  if (value.usedBy) {
    const user = names.users[value.usedBy.userId];
    const userColor = user?.color ? ` style="--name-color:${user.color}"` : '';
    reply = `<div class="reply"><img class="reply-avatar" src="${avatarOf(value.usedBy.userId, names)}" alt=""><span class="reply-name"${userColor}>${escapeHtml(user?.name ?? 'someone')}</span> used <span class="reply-command">${APPS}${escapeHtml(value.usedBy.command)}</span></div>`;
  } else if (value.replyTo) {
    const user = names.users[value.replyTo.authorId];
    const userColor = user?.color ? ` style="--name-color:${user.color}"` : '';
    const replyAvatar = avatarOf(value.replyTo.authorId, names);
    // A bot's tag comes before its name here, unlike in the message's own header
    const replyTag = user?.bot ? `<span class="app-tag">${CHECK}<span>App</span></span>` : '';
    reply = `<div class="reply"><img class="reply-avatar" src="${replyAvatar}" alt="">${replyTag}<span class="reply-name"${userColor}>${escapeHtml(user?.name ?? 'someone')}</span><div class="reply-text">${inline(value.replyTo.content, names)}</div></div>`;
  }
  // Only verified apps have the check, which webhooks aren't
  const tag = isBot || value.webhookId ? `<span class="app-tag">${value.webhookId ? '' : CHECK}<span>App</span></span>` : '';
  // Under the components, as Discord shows it for Components V2 messages
  // A text message says it was edited at the end of its text, others under their components
  const text = messageText(value.body, names);
  const edited = value.edited && !text ? '<div class="edited">(edited)</div>' : '';
  const [onlyYou, dismiss] = names.locale.startsWith('de') ? EPHEMERAL_GERMAN : ['Only you can see this', 'Dismiss message'];
  const ephemeral = value.ephemeral ? `<div class="ephemeral">${EYE}<span>${onlyYou} • <span class="dismiss">${dismiss}</span></span></div>` : '';
  const content = `${value.edited && text ? withEdited(text) : text}<div class="accessories">${forwarded(value, names, time)}${messageComponents(value.body, names, value.attachments, value.openSelect)}${edited}${ephemeral}${reactions(value, names)}${thread(value, names)}</div>`;
  const hovered = value.hovered ? ' hovered' : '';
  if (grouped) return `<div class="message grouped${hovered}">${content}${toolbar(value, names)}</div>`;
  return `<div class="message${reply ? ' with-reply' : ''}${value.ephemeral ? ' ephemeral-message' : ''}${hovered}">${toolbar(value, names)}${reply}<img class="avatar" src="${avatar}" alt=""><div class="header"><span class="username"${color}>${escapeHtml(author?.name ?? 'unknown')}</span>${tag}<span class="time">${time}</span></div>${content}</div>`;
}

/** The chat input with what's being typed, the app being this bot, the member using it. */
function typing(input: NonNullable<Frame['input']>, names: Names): string {
  const [botId, bot] = Object.entries(names.users).find(([, user]) => user.bot) ?? ['', undefined];
  return chatInput({
    text: input.text,
    channel: names.channels[input.channelId] ?? 'general',
    app: { name: bot?.name ?? 'the app', avatar: botAvatar(botId) },
    commands: input.commands,
    option: input.option,
  });
}

/**
 * A page with one column per frame, like a before and an after next to each other, in a Discord theme and chat font size. With
 * a window height, the frames with the window parts are that tall, the chat cut at the top like Discord scrolled to the end.
 */
export function renderPage(columns: { title?: string; frame: Frame }[], theme: Theme, fontSize = 16, windowHeight?: number): string {
  const css = readFileSync(join(import.meta.dir, 'page.css'), 'utf8');
  const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' }).format(new Date());
  const body = columns
    .map(({ title, frame }) => {
      const heading = title ? `<div class="column-title">${escapeHtml(title)}</div>` : '';
      const modal = frame.messages.find((value) => value.modal);
      const chat = chatOf(
        frame.messages.filter((value) => !value.modal),
        frame.names,
        time,
      );
      const overlay = modal?.modal
        ? form(modal.modal, { name: frame.names.users[modal.authorId]?.name ?? 'the app', avatar: botAvatar(modal.authorId) }, frame.names)
        : '';
      // With the channel list, the whole window, so the chat input too, empty unless someone is typing
      const typed = frame.input ?? (frame.sidebar ? { text: '', channelId: frame.sidebar.channelId } : undefined);
      const input = typed ? typing(typed, frame.names) : '';
      const content = overlay ? `<div class="with-form"><div class="chat">${chat}</div>${overlay}</div>` : `<div class="chat">${chat}</div>${input}`;
      if (!frame.sidebar) return `<div class="column">${heading}${content}</div>`;
      const { list, channelId, unread, profile } = frame.sidebar;
      const avatarOf = (member: Member) => (member.bot ? botAvatar(member.id) : defaultAvatar(member.id));
      const members = memberList(list.members, avatarOf, profile?.memberId);
      // The bot's banner and avatar are its art, members have Discord's default avatar
      const popout = profile
        ? profilePopout(
            profile.app ? { ...profile, banner: profile.banner ?? botBanner() } : profile,
            profile.app ? botAvatar(profile.memberId) : defaultAvatar(profile.memberId),
            frame.names,
            acronym,
          )
        : '';
      const viewer = list.members.find((member) => member.id === list.viewerId);
      const panel = viewer ? userPanel(viewer, avatarOf(viewer)) : '';
      const main = `<div class="column-main">${channelHeader(list, channelId)}<div class="channel-body"><div class="channel-chat">${content}</div>${members}${popout}</div></div>`;
      const size = windowHeight ? ` window" style="height:${windowHeight}px` : '';
      return `<div class="column${size}">${heading}${titleBar(list.server)}<div class="with-sidebar">${sidebar(list, channelId, unread, panel)}${main}</div></div>`;
    })
    .join('');
  return `<!DOCTYPE html><html style="font-size:${fontSize}px"><head><meta charset="utf-8"><style>${fontFaces()}\n${css}</style></head><body class="theme-${theme}">${MEMBER_MASKS}<div class="columns">${body}</div>${body.includes('class="profile"') ? FIT_POPOUTS : ''}</body></html>`;
}
