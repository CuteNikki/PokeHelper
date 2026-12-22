import {
  type AnyThreadChannel,
  AttachmentBuilder,
  type Collection,
  ComponentType,
  ContainerBuilder,
  FileBuilder,
  type Guild,
  type Message,
  type TextChannel,
  TextDisplayBuilder,
  userMention,
} from 'discord.js';

import type { Ticket } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { messageOf } from 'utility/response';
import { ThemeColors } from 'utility/theme';
import type { TicketChannel } from 'utility/tickets/channel';

/**
 * A ticket's transcript: everything said in it, as a web page that looks a bit like Discord, and as plain text to search through.
 * Mentions are written as names, as the IDs mean nothing outside Discord. Pictures are saved in the web page, as links to Discord's
 * files stop working after about a day, as many as fit in a message's files. Other files stay links.
 */

/** The most messages in a transcript, the newest ones, so it stays a file Discord takes. */
export const MAX_TRANSCRIPT_MESSAGES = 2000;

/** One message as the transcript shows it. */
export interface TranscriptMessage {
  authorName: string;
  authorTag: string;
  avatarUrl: string;
  bot: boolean;
  createdAt: Date;
  edited: boolean;
  /** Its text with mentions as names, the text of its components and embeds included. */
  text: string;
  attachments: TranscriptFile[];
}

/** A file sent with a message. */
export interface TranscriptFile {
  name: string;
  url: string;
  image: boolean;
  /** Its size in bytes. */
  size: number;
  /** The picture itself, as a data URL, for pictures saved in the web page. */
  data?: string;
}

/** What the transcript's heading says about the ticket. */
export interface TranscriptInfo {
  title: string;
  /** Lines of label and value, like who opened it. */
  details: [label: string, value: string][];
  /** Said when not all messages fit. */
  cutNote: string | null;
  /** Said when files only link to Discord, where the links stop working. */
  filesNote: string | null;
}

/** Names for what mentions point at, so they can be written as names. */
export interface MentionNames {
  user: (id: string) => string | undefined;
  role: (id: string) => string | undefined;
  channel: (id: string) => string | undefined;
}

const MENTION = /<(@!?|@&|#)(\d{17,20})>|<a?:(\w{2,32}):\d{17,20}>|<t:(-?\d{1,13})(?::[tTdDfFR])?>/g;

/** A message's text with mentions, custom emoji and timestamps written out, as they're only IDs outside Discord. */
export function writeOutMentions(text: string, names: MentionNames): string {
  return text.replace(MENTION, (match, kind: string | undefined, id: string | undefined, emoji: string | undefined, timestamp: string | undefined) => {
    if (emoji) return `:${emoji}:`;
    if (timestamp) {
      // Discord shows a time too far out as typed, and so does the transcript
      const date = new Date(Number(timestamp) * 1000);
      return Number.isNaN(date.getTime()) ? match : formatTime(date);
    }
    if (!kind || !id) return match;
    if (kind === '#') return `#${names.channel(id) ?? 'unknown-channel'}`;
    if (kind === '@&') return `@${names.role(id) ?? 'unknown-role'}`;
    return `@${names.user(id) ?? id}`;
  });
}

/** A time in UTC, as the transcript is read outside Discord, which would show it in each reader's own timezone. */
export function formatTime(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/** All text in a message's components, like the bot's own messages, which have no plain content. */
function componentText(components: unknown[]): string[] {
  const texts: string[] = [];
  for (const component of components as { type?: number; content?: string; components?: unknown[]; accessory?: unknown }[]) {
    if (component.type === ComponentType.TextDisplay && component.content) texts.push(component.content);
    if (component.components) texts.push(...componentText(component.components));
  }
  return texts;
}

/** A message as the transcript shows it. */
export function toTranscriptMessage(message: Message, names: MentionNames, isBot = (from: Message) => from.author.bot): TranscriptMessage {
  const parts = [
    message.content,
    ...componentText(message.components.map((component) => component.toJSON())),
    ...message.embeds.map((embed) => [embed.title, embed.description].filter(Boolean).join('\n')),
  ].filter(Boolean);
  return {
    authorName: message.member?.displayName ?? message.author.displayName,
    authorTag: message.author.username,
    avatarUrl: message.author.displayAvatarURL({ size: 64 }),
    bot: isBot(message),
    createdAt: message.createdAt,
    edited: message.editedTimestamp !== null,
    text: writeOutMentions(parts.join('\n'), names),
    attachments: message.attachments.map((attachment) => ({
      name: attachment.name,
      url: attachment.url,
      image: attachment.contentType?.startsWith('image/') ?? false,
      size: attachment.size,
    })),
  };
}

/** The plain text transcript: a line per message, and its files under it. */
export function renderTranscriptText(info: TranscriptInfo, messages: TranscriptMessage[]): string {
  const lines = [info.title, ...info.details.map(([label, value]) => `${label}: ${value}`)];
  if (info.cutNote) lines.push(info.cutNote);
  lines.push('');
  for (const message of messages) {
    const edited = message.edited ? ' (edited)' : '';
    lines.push(`[${formatTime(message.createdAt)}] ${message.authorName} (@${message.authorTag})${edited}: ${message.text}`);
    for (const attachment of message.attachments) lines.push(`    ${attachment.name}: ${attachment.url}`);
  }
  return `${lines.join('\n')}\n`;
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Discord's most used formatting, on escaped text: code, links, bold, italics, strikethrough, headings, quotes and small text. */
export function formatHtml(text: string): string {
  const kept: string[] = [];
  const keep = (html: string) => {
    kept.push(html);
    return `\uE000${kept.length - 1}\uE000`;
  };
  // Code and links first, kept aside so nothing inside them is formatted, like underscores in a link
  const html = escapeHtml(text)
    .replace(/```(?:\w*\n)?([\s\S]*?)```/g, (_match, code: string) => keep(`<pre>${code}</pre>`))
    .replace(/`([^`\n]+)`/g, (_match, code: string) => keep(`<code>${code}</code>`))
    // The text is escaped by now, so a link ends at an escaped character, like the > of <https://...>, but keeps its own &
    .replace(/https?:\/\/(?:&amp;|[^\s<&])*(?:&amp;|[^\s<&.,;:!?)\]])/g, (url) => keep(`<a href="${url}" target="_blank" rel="noreferrer">${url}</a>`))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .split('\n')
    .map((line) => {
      const heading = /^(#{1,3}) (.+)$/.exec(line);
      if (heading) return `<h${heading[1]!.length + 2}>${heading[2]}</h${heading[1]!.length + 2}>`;
      if (line.startsWith('-# ')) return `<small>${line.slice(3)}</small>`;
      if (line.startsWith('&gt; ')) return `<blockquote>${line.slice(5)}</blockquote>`;
      return line;
    })
    .join('<br>')
    // Headings and quotes are blocks, which already start a new line
    .replace(/<\/(h3|h4|h5|blockquote)><br>/g, '</$1>');
  return html.replace(/\uE000(\d+)\uE000/g, (_match, index: string) => kept[Number(index)] ?? '');
}

const STYLE = `
:root { color-scheme: dark; }
body { margin: 0; background: #313338; color: #dbdee1; font: 15px/1.4 "gg sans", "Noto Sans", Helvetica, Arial, sans-serif; }
header { padding: 20px 24px; background: #2b2d31; border-bottom: 1px solid #1f2023; }
header h1 { margin: 0 0 8px; font-size: 20px; color: #f2f3f5; }
header dl { display: grid; grid-template-columns: max-content 1fr; gap: 2px 16px; margin: 0; }
header dt { color: #949ba4; }
header dd { margin: 0; }
.note { margin-top: 8px; color: #f0b232; }
main { padding: 8px 0 24px; }
.message { display: flex; gap: 16px; padding: 4px 24px; }
.message:hover { background: #2e3035; }
.message img.avatar { width: 40px; height: 40px; border-radius: 50%; flex: none; margin-top: 2px; }
.author { font-weight: 600; color: #f2f3f5; }
.bot { margin-left: 4px; padding: 0 4px; border-radius: 3px; background: #5865f2; color: #fff; font-size: 11px; vertical-align: 1px; }
time, .edited { margin-left: 6px; color: #949ba4; font-size: 12px; }
.text { white-space: normal; overflow-wrap: anywhere; }
.text h3, .text h4, .text h5 { margin: 4px 0; color: #f2f3f5; }
.text small { color: #949ba4; font-size: 12px; }
blockquote { margin: 0; padding-left: 10px; border-left: 4px solid #4e5058; }
code, pre { background: #2b2d31; border-radius: 4px; font-family: Consolas, "Courier New", monospace; font-size: 13px; }
code { padding: 1px 4px; }
pre { margin: 4px 0; padding: 8px; white-space: pre-wrap; border: 1px solid #1e1f22; }
a { color: #00a8fc; }
.files { display: flex; flex-direction: column; gap: 4px; margin-top: 4px; }
.files img { max-width: min(400px, 100%); max-height: 300px; border-radius: 8px; }
`;

/** The transcript as a web page, which works on its own, besides avatars and files that only link to Discord. */
export function renderTranscriptHtml(info: TranscriptInfo, messages: TranscriptMessage[], language: string): string {
  const details = info.details.map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`).join('');
  const body = messages
    .map((message) => {
      const files = message.attachments
        .map((file) =>
          file.data
            ? `<img src="${file.data}" alt="${escapeHtml(file.name)}">`
            : file.image
              ? `<a href="${escapeHtml(file.url)}" target="_blank" rel="noreferrer"><img src="${escapeHtml(file.url)}" alt="${escapeHtml(file.name)}" loading="lazy"></a>`
              : `<a href="${escapeHtml(file.url)}" target="_blank" rel="noreferrer">${escapeHtml(file.name)}</a>`,
        )
        .join('');
      return [
        '<div class="message">',
        `<img class="avatar" src="${escapeHtml(message.avatarUrl)}" alt="" loading="lazy">`,
        '<div>',
        `<div><span class="author" title="@${escapeHtml(message.authorTag)}">${escapeHtml(message.authorName)}</span>`,
        message.bot ? '<span class="bot">BOT</span>' : '',
        `<time datetime="${message.createdAt.toISOString()}">${formatTime(message.createdAt)}</time>`,
        message.edited ? '<span class="edited">(edited)</span>' : '',
        '</div>',
        message.text ? `<div class="text">${formatHtml(message.text)}</div>` : '',
        files ? `<div class="files">${files}</div>` : '',
        '</div></div>',
      ].join('');
    })
    .join('\n');

  return `<!doctype html>
<html lang="${escapeHtml(language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(info.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<header><h1>${escapeHtml(info.title)}</h1><dl>${details}</dl>${[info.cutNote, info.filesNote].map((note) => (note ? `<p class="note">${escapeHtml(note)}</p>` : '')).join('')}</header>
<main>
${body}
</main>
</body>
</html>
`;
}

/** The newest messages of a channel, at most {@link MAX_TRANSCRIPT_MESSAGES}, oldest first, and whether there were more. */
async function fetchMessages(channel: TextChannel | AnyThreadChannel): Promise<{ messages: Message[]; cut: boolean }> {
  const messages: Message[] = [];
  let before: string | undefined;
  while (messages.length < MAX_TRANSCRIPT_MESSAGES) {
    const batch: Collection<string, Message> = await channel.messages.fetch({ limit: DiscordLimits.messagesPerRequest, before });
    messages.push(...batch.values());
    if (batch.size < DiscordLimits.messagesPerRequest) return { messages: messages.reverse(), cut: false };
    before = batch.last()?.id;
  }
  return { messages: messages.slice(0, MAX_TRANSCRIPT_MESSAGES).reverse(), cut: true };
}

/** Room left in a message's files for the transcript's own text, which is guessed before the pictures are added. */
const UPLOAD_MARGIN = 256 * 1024;
/** How long saving pictures may take altogether, as closing a ticket waits for it. */
const EMBED_TIME = 30_000;
/** How long one picture may take to download. */
const DOWNLOAD_TIME = 10_000;

/** How many bytes a file takes as base64, which is how a data URL holds it. */
export const base64Size = (bytes: number) => Math.ceil(bytes / 3) * 4;

/**
 * Which pictures fit in the room there is, saved as base64, newest first, as the end of a ticket is usually what matters. A picture
 * too big for the room left is skipped for smaller ones before it. Returns the indexes of the ones to save.
 */
export function pickImagesToEmbed(sizes: number[], room: number): Set<number> {
  const picked = new Set<number>();
  let left = room;
  for (let index = sizes.length - 1; index >= 0; index--) {
    const size = base64Size(sizes[index]!);
    if (size > left) continue;
    picked.add(index);
    left -= size;
  }
  return picked;
}

/** A picture from Discord as a data URL, or null if it couldn't be downloaded in time or isn't a picture. */
async function downloadImage(url: string, maxBytes: number): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIME) });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !type.startsWith('image/')) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (base64Size(bytes.length) > maxBytes) return null;
    return `data:${type};base64,${bytes.toString('base64')}`;
  } catch (error) {
    logger.debug(error, `Failed to download a picture for a transcript`);
    return null;
  }
}

/** Save as many of the pictures in the web page as fit in a message's files next to the rest of the transcript, in the files themselves. */
async function embedImages(entries: TranscriptMessage[], room: number) {
  const images = entries.flatMap((entry) => entry.attachments.filter((file) => file.image));
  const picked = pickImagesToEmbed(
    images.map((file) => file.size),
    room,
  );
  const deadline = Date.now() + EMBED_TIME;
  let left = room;
  // Newest first, like they were picked, so running out of time leaves out the oldest
  for (let index = images.length - 1; index >= 0 && Date.now() < deadline; index--) {
    const file = images[index]!;
    if (!picked.has(index)) continue;
    // Checked again with what was downloaded, as a file can be bigger than Discord said
    const data = await downloadImage(file.url, left);
    if (!data) continue;
    file.data = data;
    left -= data.length;
  }
}

/** A ticket's transcript as files, named after its number, to post and send. */
export interface Transcript {
  files: AttachmentBuilder[];
  messageCount: number;
}

/** What a transcript is of, besides the messages in its channel. */
export interface TranscriptOf {
  /** What its files are called. */
  name: string;
  title: string;
  /** Lines of its heading, between its channel and when it was opened. */
  details: TranscriptInfo['details'];
  /** What it's from, for when it was opened and closed and why. */
  from: Pick<Ticket, 'createdAt' | 'closedAt' | 'closeReason'>;
  /** Whether a message is marked as a bot's. By default, all that aren't a member's. */
  isBot?: (message: Message) => boolean;
}

/** Make a transcript of a channel or thread, in the server's language. */
export async function makeTranscriptFiles(channel: TextChannel | AnyThreadChannel, about: TranscriptOf, t: Translate): Promise<Transcript> {
  const { guild } = channel;
  const { messages, cut } = await fetchMessages(channel);
  const names = mentionNames(guild);
  const info: TranscriptInfo = {
    title: about.title,
    details: [
      [t('tickets.transcript.channel'), `#${channel.name}`],
      ...about.details,
      [t('tickets.transcript.opened'), formatTime(about.from.createdAt)],
      ...(about.from.closedAt ? [[t('tickets.transcript.closed'), formatTime(about.from.closedAt)] as [string, string]] : []),
      ...(about.from.closeReason ? [[t('tickets.transcript.reason'), about.from.closeReason] as [string, string]] : []),
      [t('tickets.transcript.messages'), String(messages.length)],
    ],
    cutNote: cut ? t('tickets.transcript.cut', { count: MAX_TRANSCRIPT_MESSAGES }) : null,
    filesNote: null,
  };
  const entries = messages.map((message) => toTranscriptMessage(message, names, about.isBot));
  const text = Buffer.from(renderTranscriptText(info, entries));
  const textOnlyHtml = Buffer.byteLength(renderTranscriptHtml(info, entries, t('locale')));
  await embedImages(entries, DiscordLimits.uploadSize - text.length - textOnlyHtml - UPLOAD_MARGIN);
  if (entries.some((entry) => entry.attachments.some((file) => !file.data))) info.filesNote = t('tickets.transcript.linkedFiles');

  return {
    files: [
      new AttachmentBuilder(Buffer.from(renderTranscriptHtml(info, entries, t('locale'))), { name: `${about.name}.html` }),
      new AttachmentBuilder(text, { name: `${about.name}.txt` }),
    ],
    messageCount: messages.length,
  };
}

const mentionNames = (guild: Guild): MentionNames => ({
  user: (id) => guild.members.cache.get(id)?.displayName ?? guild.client.users.cache.get(id)?.username,
  role: (id) => guild.roles.cache.get(id)?.name,
  channel: (id) => guild.channels.cache.get(id)?.name,
});

/** Make a ticket's transcript from its channel, in the server's language. */
export const makeTranscript = (channel: TicketChannel, ticket: Ticket, t: Translate): Promise<Transcript> =>
  makeTranscriptFiles(
    channel,
    {
      name: `ticket-${ticket.number}`,
      title: t('tickets.transcript.title', { number: ticket.number, server: channel.guild.name }),
      details: [[t('tickets.transcript.opener'), mentionNames(channel.guild).user(ticket.openerId) ?? ticket.openerId]],
      from: ticket,
    },
    t,
  );

/** The files of a transcript as components, as a Components V2 message only shows the files it points to. */
export const transcriptFileComponents = (files: AttachmentBuilder[]) => files.map((file) => new FileBuilder().setURL(`attachment://${file.name}`));

/** Send a closed ticket's transcript to whoever opened it. Someone who doesn't take DMs from the server simply doesn't get it. */
export async function sendTranscriptToOpener(guild: Guild, ticket: Ticket, transcript: Transcript, t: Translate) {
  const user = await guild.client.users.fetch(ticket.openerId).catch(() => null);
  if (!user) return;
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(t('tickets.transcript.dm', { number: ticket.number, server: guild.name, user: userMention(ticket.openerId) })),
    )
    .addFileComponents(transcriptFileComponents(transcript.files));
  await user
    .send({ ...messageOf(container), files: transcript.files })
    .catch((error: unknown) => logger.debug(error, `Couldn't send the transcript of ticket #${ticket.number} to ${ticket.openerId}`));
}
