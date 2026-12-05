import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { messageContent, type Attachments, type MessageBody } from './components';
import { escapeHtml, type Names } from './markdown';

/** What a preview step left on screen, from run.ts, which page.ts draws. */
export interface Frame {
  scene: string;
  /** What the step did, like `/giveaway list` or `Manage`. */
  label: string;
  messages: PreviewMessage[];
  names: Names;
}

export interface PreviewMessage {
  body: MessageBody;
  ephemeral: boolean;
  /** The bot's or a member's ID, who sent it. */
  authorId: string;
  /** For a reply to a command: who used which, shown above it. */
  usedBy?: { userId: string; command: string };
  attachments: Attachments;
  /** Edited after it was sent, like after pressing one of its buttons. */
  edited?: boolean;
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

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z"/></svg>';
/** The icon in front of a command in the line above its reply. */
const APPS =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/></g></svg>';
const EYE =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5C5.6 5 2 12 2 12s3.6 7 10 7 10-7 10-7-3.6-7-10-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/></svg>';

/** Discord's default avatars, one of six by ID, for members without a picture. */
const defaultAvatar = (id: string) => `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(id) >> 22n) % 6}.png`;

/** The bot's avatar, the icon from art/out if it was rendered there, else Discord's default. */
function botAvatar(id: string): string {
  const path = join(process.cwd(), 'art', 'out', 'standard', 'icon.png');
  return existsSync(path) ? `data:image/png;base64,${readFileSync(path).toString('base64')}` : defaultAvatar(id);
}

function message(value: PreviewMessage, names: Names, time: string): string {
  const author = names.users[value.authorId];
  const isBot = author?.bot ?? false;
  const avatar = isBot ? botAvatar(value.authorId) : defaultAvatar(value.authorId);
  const color = author?.color ? ` style="--name-color:${author.color}"` : '';
  let reply = '';
  if (value.usedBy) {
    const user = names.users[value.usedBy.userId];
    const userColor = user?.color ? ` style="--name-color:${user.color}"` : '';
    reply = `<div class="reply"><img class="reply-avatar" src="${defaultAvatar(value.usedBy.userId)}" alt=""><span class="reply-name"${userColor}>${escapeHtml(user?.name ?? 'someone')}</span> used <span class="reply-command">${APPS}${escapeHtml(value.usedBy.command)}</span></div>`;
  }
  const tag = isBot ? `<span class="app-tag">${CHECK}App</span>` : '';
  // Under the components, as Discord shows it for Components V2 messages
  const edited = value.edited ? '<div class="edited">(edited)</div>' : '';
  const ephemeral = value.ephemeral ? `<div class="ephemeral">${EYE}Only you can see this • <span class="dismiss">Dismiss message</span></div>` : '';
  return `<div class="message${reply ? ' with-reply' : ''}">${reply}<img class="avatar" src="${avatar}" alt=""><div class="header"><span class="username"${color}>${escapeHtml(author?.name ?? 'unknown')}</span>${tag}<span class="time">${time}</span></div>${messageContent(value.body, names, value.attachments)}${edited}${ephemeral}</div>`;
}

/** A page with one column per frame, like a before and an after next to each other, in a Discord theme and chat font size. */
export function renderPage(columns: { title?: string; frame: Frame }[], theme: Theme, fontSize = 16): string {
  const css = readFileSync(join(import.meta.dir, 'page.css'), 'utf8');
  const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' }).format(new Date());
  const body = columns
    .map(({ title, frame }) => {
      const heading = title ? `<div class="column-title">${escapeHtml(title)}</div>` : '';
      return `<div class="column">${heading}<div class="chat">${frame.messages.map((value) => message(value, frame.names, time)).join('')}</div></div>`;
    })
    .join('');
  return `<!DOCTYPE html><html style="font-size:${fontSize}px"><head><meta charset="utf-8"><style>${fontFaces()}\n${css}</style></head><body class="theme-${theme}"><div class="columns">${body}</div></body></html>`;
}
