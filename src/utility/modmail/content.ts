import { type Attachment, FileBuilder, MediaGalleryBuilder, type Message, MessageFlags, subtext, TextDisplayBuilder } from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';
import { SECOND } from 'utility/duration';
import type { Translate } from 'utility/i18next';

/**
 * What of a message is passed on, both ways: its text, stickers as links, and its files. Files are uploaded again, as links to
 * Discord's files stop working after about a day. Ones too big for the bot are links all the same, which is said.
 */

/** Staff messages starting with this stay in the thread. */
export const NOTE_PREFIX = '//';
/** The longest a message without components can be. */
const MAX_CONTENT_LENGTH = 2000;

export const isNote = (content: string) => content.trimStart().startsWith(NOTE_PREFIX);

/** A file to upload again, with a name of its own in the message. */
export interface PassedFile {
  name: string;
  url: string;
  spoiler: boolean;
  /** Whether it's a picture or video Discord shows, or another file, which is listed. */
  media: boolean;
}

export interface PassedMessage {
  text: string;
  files: PassedFile[];
}

/** The pictures and videos Discord can show. Others, like SVGs, would be an empty spot where a picture should be. */
const SHOWN_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime']);

type SourceFile = Pick<Attachment, 'name' | 'url' | 'size' | 'spoiler' | 'contentType'>;

/** What the name of a file starts with to be hidden until it's clicked, which is the only way to say so in a message without components. */
const SPOILER_PREFIX = 'SPOILER_';

/** A name Discord finds the file by in the message, different from the others'. */
function uniqueName(name: string, spoiler: boolean, taken: Set<string>): string {
  const plain = name.startsWith(SPOILER_PREFIX) ? name.slice(SPOILER_PREFIX.length) : name;
  const safe = plain.replace(/[^\w.-]+/g, '_') || 'file';
  const prefix = spoiler ? SPOILER_PREFIX : '';
  let unique = `${prefix}${safe}`;
  for (let count = 2; taken.has(unique); count++) unique = `${prefix}${count}-${safe}`;
  taken.add(unique);
  return unique;
}

/** Which files fit in a message together, in their order, and which are too big. */
export function sortFiles(attachments: SourceFile[], room: number = DiscordLimits.uploadSize): { files: PassedFile[]; tooBig: SourceFile[] } {
  const files: PassedFile[] = [];
  const tooBig: SourceFile[] = [];
  const names = new Set<string>();
  let left = room;
  for (const attachment of attachments) {
    if (attachment.size > left) {
      tooBig.push(attachment);
      continue;
    }
    left -= attachment.size;
    files.push({
      name: uniqueName(attachment.name, attachment.spoiler, names),
      url: attachment.url,
      spoiler: attachment.spoiler,
      // The type can have more after it, like which characters a text has
      media: SHOWN_TYPES.has(attachment.contentType?.split(';')[0]!.trim().toLowerCase() ?? ''),
    });
  }
  return { files, tooBig };
}

/** What a message passes on, or null if there's nothing in it that can be, like a poll. A forwarded message is what was in it. */
export function readMessage(message: Message, t: Translate): PassedMessage | null {
  const source = message.messageSnapshots.first() ?? message;
  const { files, tooBig } = sortFiles([...source.attachments.values()]);
  const text = [
    source.content,
    ...source.stickers.map((sticker) => `[${sticker.name}](${sticker.url})`),
    ...tooBig.map((file) => `[${file.name}](${file.url})`),
    tooBig.length > 0 ? subtext(t('modmail.message.tooBig', { count: tooBig.length })) : '',
  ]
    .filter(Boolean)
    .join('\n');
  return text || files.length > 0 ? { text, files } : null;
}

/** How long downloading a file may take. */
const DOWNLOAD_TIME = 30 * SECOND;

/**
 * The files to send with a message, downloaded. Throws if one can't be, as discord.js would send whatever came back in its place, like
 * an error page called screenshot.png.
 */
export const downloadFiles = (files: PassedFile[]) =>
  Promise.all(
    files.map(async ({ name, url }) => {
      const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIME) });
      if (!response.ok) throw new Error(`Discord answered ${response.status} for the file ${name}`);
      return { attachment: Buffer.from(await response.arrayBuffer()), name };
    }),
  );

/** A message made of components: a small line above, the text and the files. The line goes when the text needs all the room there is. */
export function componentsOf({ text, files }: PassedMessage, above: string | null) {
  const line = above && above.length + text.length <= DiscordLimits.messageTextLength ? above : null;
  const media = files.filter((file) => file.media);
  return {
    components: [
      ...[line, text].filter((part) => part !== null && part !== '').map((part) => new TextDisplayBuilder().setContent(part!)),
      ...(media.length > 0
        ? [new MediaGalleryBuilder().addItems(media.map((file) => ({ media: { url: `attachment://${file.name}` }, spoiler: file.spoiler })))]
        : []),
      ...files.filter((file) => !file.media).map((file) => new FileBuilder().setURL(`attachment://${file.name}`).setSpoiler(file.spoiler)),
    ],
    flags: MessageFlags.IsComponentsV2 as const,
  };
}

/** A member's message as it's posted in the thread: like they wrote it, or made of components when it's longer than bots can write. */
export function postOf(message: PassedMessage, above: string | null) {
  const content = [above, message.text].filter(Boolean).join('\n');
  return content.length <= MAX_CONTENT_LENGTH ? { content } : componentsOf(message, above);
}
