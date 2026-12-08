import { existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  ButtonStyle,
  ComponentType,
  MessageFlags,
  SelectMenuDefaultValueType,
  SeparatorSpacingSize,
  type APIEmbed,
  type APISelectMenuOption,
  type RESTAPIPoll,
  type APIMessageComponent,
  type APIMessageTopLevelComponent,
} from 'discord.js';

import { embed } from './embeds';
import { escapeHtml, inline, markdown, type Names } from './markdown';

/** A message's components as HTML, Components V2 and the older action rows, like Discord lays them out. */

/** Pictures sent with the message, like `attachment://chart.png`, by file name, as data URLs. */
export type Attachments = Record<string, string>;

const CHEVRON_DOWN =
  '<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.3 9.3a1 1 0 0 1 1.4 0l5.3 5.29 5.3-5.3a1 1 0 1 1 1.4 1.42l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.42Z"/></svg>';
const CHEVRON_UP =
  '<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.3 14.7a1 1 0 0 0 1.4 0L12 9.42l5.3 5.3a1 1 0 0 0 1.4-1.42l-6-6a1 1 0 0 0-1.4 0l-6 6a1 1 0 0 0 0 1.42Z"/></svg>';
const CHOSEN =
  '<svg class="select-chosen" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="white"/><path fill="currentColor" fill-rule="evenodd" d="M12 23a11 11 0 1 0 0-22 11 11 0 0 0 0 22Zm5.7-13.3a1 1 0 0 0-1.4-1.4L10 14.58l-2.3-2.3a1 1 0 0 0-1.4 1.42l3 3a1 1 0 0 0 1.4 0l7-7Z" clip-rule="evenodd"/></svg>';
const EXTERNAL =
  '<svg class="external" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15 2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 1 1-2 0V4.41l-4.3 4.3a1 1 0 1 1-1.4-1.42L19.58 3H16a1 1 0 0 1-1-1Z"/><path fill="currentColor" d="M5 2a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-6a1 1 0 1 0-2 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6a1 1 0 1 0 0-2H5Z"/></svg>';

const BUTTON_CLASSES: Record<number, string> = {
  [ButtonStyle.Primary]: 'primary',
  [ButtonStyle.Secondary]: 'secondary',
  [ButtonStyle.Success]: 'success',
  [ButtonStyle.Danger]: 'danger',
  [ButtonStyle.Link]: 'secondary',
  [ButtonStyle.Premium]: 'primary',
};

/** A file's URL: the picture sent with the message, or the URL itself. */
/** Something behind a spoiler, as Discord hides it until clicked: blurred under a grey cover with "Spoiler" on it. */
const hidden = (content: string) => `<div class="spoiler-box"><div class="spoiler-warning">Spoiler</div><div class="spoiler-inner">${content}</div></div>`;

const mediaUrl = (url: string, attachments: Attachments) => (url.startsWith('attachment://') ? (attachments[url.slice(13)] ?? '') : url);

/** Discord's icons for kinds of files, by extension; anything else gets the one for unknown files. */
const FILE_KINDS: [kind: string, extensions: RegExp][] = [
  ['acrobat', /\.pdf$/i],
  ['archive', /\.(zip|rar|7z|tar|gz|bz2|xz)$/i],
  ['audio', /\.(mp3|wav|ogg|flac|m4a|aac)$/i],
  ['video', /\.(mp4|mov|webm|mkv|avi)$/i],
  ['spreadsheet', /\.(xlsx?|csv|ods|numbers)$/i],
  ['webcode', /\.(html?|xhtml|css|xml|xsd|styl)$/i],
  ['document', /\.(txt|rtf|docx?|md|pages|pptx?|key|log)$/i],
  ['code', /\.(json|js|ts|py|rb|java|c|cpp|cs|h|go|rs|lua|php|sh|bash|bat|yaml|yml|toml|sql|conf)$/i],
];

/** Discord's icons for files aren't in the repository, like its font: put them in assets/discord as icon-file-<kind>.svg. */
const ICON_DIR = join(process.cwd(), 'assets', 'discord');

/** A file's size like Discord writes it on the file's card: bytes below 1 KB, then KB, MB or GB with two decimals. */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(2)} ${units[unit]}`;
}

/** A file sent with the message, as Discord's card for it: the icon for its kind, its name as a link and its size. */
function file(url: string, attachments: Attachments): string {
  const name = url.replace('attachment://', '');
  const kind = FILE_KINDS.find(([, extensions]) => extensions.test(name))?.[0] ?? 'unknown';
  const iconPath = join(ICON_DIR, `icon-file-${kind}.svg`);
  const icon = existsSync(iconPath) ? `<img class="file-icon" alt="" src="file://${iconPath}">` : '<span class="file-icon"></span>';
  const data = attachments[name];
  const bytes = data ? Buffer.from(data.slice(data.indexOf(',') + 1), 'base64').length : 0;
  return `<div class="file-card">${icon}<div class="file-inner"><div class="file-name">${escapeHtml(name)}</div><div class="file-size">${fileSize(bytes)}</div></div></div>`;
}

/**
 * A media gallery laid out like Discord's: one picture keeps its shape; two sit side by side; three are a big one with two
 * stacked beside it; four are a 2 by 2 grid; more fill rows of three, under one wide picture or a pair for what doesn't fit.
 */
function gallery(pictures: string[], plain = false): string {
  const kind = plain ? 'gallery plain' : 'gallery';
  // Discord sets one picture inline, so the line around it adds a little room under it
  if (pictures.length === 1) return `<div class="gallery-line"><div class="${kind} single">${pictures[0]}</div></div>`;
  const items = (list: string[]) => list.map((picture) => `<div class="gallery-item"><div class="gallery-frame">${picture}</div></div>`).join('');
  const row = (kind: string, list: string[]) => `<div class="gallery-${kind}">${items(list)}</div>`;
  if (pictures.length === 3) {
    return `<div class="${kind}"><div class="gallery-three">${items(pictures.slice(0, 1))}<div class="gallery-stack">${items(pictures.slice(1))}</div></div></div>`;
  }
  if (pictures.length === 4) return `<div class="${kind}">${row('four', pictures)}</div>`;
  const top = pictures.length % 3;
  const first = top === 1 ? row('wide', pictures.slice(0, 1)) : top === 2 ? row('pair', pictures.slice(0, 2)) : '';
  const rest = pictures.slice(top);
  return `<div class="${kind}">${first}${rest.length > 0 ? row('grid', rest) : ''}</div>`;
}

/** An emoji on a button or select option, which can be a custom one by ID or a unicode one. */
function emoji(value: { id?: string | null; name?: string | null; animated?: boolean } | undefined, names: Names): string {
  if (!value) return '';
  if (value.id) return inline(`<${value.animated ? 'a' : ''}:${value.name ?? 'emoji'}:${value.id}>`, names);
  return value.name ? inline(value.name, names) : '';
}

function button(component: Extract<APIMessageComponent, { type: ComponentType.Button }>, names: Names): string {
  const style = BUTTON_CLASSES[component.style] ?? 'secondary';
  const label = 'label' in component && component.label ? `<span class="label">${escapeHtml(component.label)}</span>` : '';
  const icon = 'emoji' in component ? emoji(component.emoji, names) : '';
  const link = component.style === ButtonStyle.Link ? EXTERNAL : '';
  return `<div class="button ${style}${component.disabled ? ' disabled' : ''}">${icon}${label}${link}</div>`;
}

/** A select's list while it's open: each choice with its emoji and description, the chosen ones with a check. */
function selectList(options: APISelectMenuOption[], names: Names): string {
  // Without an emoji of its own a choice lines up with the others' text, when they have one
  const indent = options.some((option) => option.emoji);
  const rows = options.map((option) => {
    const text = `<div class="select-option-text${indent && !option.emoji ? ' indented' : ''}"><div class="select-option-label">${escapeHtml(option.label)}</div>${option.description ? `<div class="select-option-description">${escapeHtml(option.description)}</div>` : ''}</div>`;
    return `<div class="select-option${option.default ? ' chosen' : ''}">${emoji(option.emoji, names)}${text}${option.default ? CHOSEN : ''}</div>`;
  });
  return `<div class="select-list">${rows.join('')}</div>`;
}

/** The names of a user, role or channel select's chosen values. Not checked against Discord, which may draw them differently. */
function chosenEntities(component: APIMessageComponent, names: Names): string[] {
  if (!('default_values' in component) || !component.default_values) return [];
  return component.default_values.map((value) => {
    if (value.type === SelectMenuDefaultValueType.Role) return `@${names.roles[value.id]?.name ?? 'role'}`;
    if (value.type === SelectMenuDefaultValueType.Channel) return `#${names.channels[value.id] ?? 'channel'}`;
    return names.users[value.id]?.name ?? 'user';
  });
}

export function select(component: APIMessageComponent, names: Names, open = false): string {
  const options = component.type === ComponentType.StringSelect ? component.options : [];
  const chosen = options.filter((option) => option.default);
  const entities = chosenEntities(component, names);
  const text = chosen.length
    ? `<span class="value">${chosen.map((option) => `${emoji(option.emoji, names)}${escapeHtml(option.label)}`).join(', ')}</span>`
    : entities.length
      ? `<span class="value">${escapeHtml(entities.join(', '))}</span>`
      : `<span class="placeholder">${escapeHtml(('placeholder' in component && component.placeholder) || 'Make a selection')}</span>`;
  const disabled = 'disabled' in component && component.disabled ? ' disabled' : '';
  if (!open) return `<div class="select${disabled}">${text}${CHEVRON_DOWN}</div>`;
  return `<div class="select-holder"><div class="select open">${text}${CHEVRON_UP}</div>${selectList(options, names)}</div>`;
}

/** One component and what it holds; `open` is the custom ID of a select that's open. */
export function component(value: APIMessageComponent | APIMessageTopLevelComponent, names: Names, attachments: Attachments, open?: string): string {
  switch (value.type) {
    case ComponentType.Container: {
      const accent = value.accent_color != null ? ` style="--accent:#${value.accent_color.toString(16).padStart(6, '0')}"` : '';
      const inner = value.components.map((child) => component(child, names, attachments, open)).join('');
      const box = `<div class="container${value.accent_color != null ? ' accent' : ''}"${accent}>${inner}</div>`;
      return value.spoiler ? hidden(box) : box;
    }
    case ComponentType.TextDisplay:
      return `<div class="markup text-display">${markdown(value.content, names)}</div>`;
    case ComponentType.Separator: {
      const size = value.spacing === SeparatorSpacingSize.Large ? 'large' : 'small';
      return `<div class="separator ${size}${value.divider === false ? '' : ' divider'}"></div>`;
    }
    case ComponentType.Section: {
      const texts = value.components.map((child) => component(child, names, attachments, open)).join('');
      const accessory = component(value.accessory, names, attachments, open);
      return `<div class="section"><div class="section-text">${texts}</div><div class="accessory">${accessory}</div></div>`;
    }
    case ComponentType.Thumbnail:
      return `<img class="thumbnail" alt="${escapeHtml(value.description ?? '')}" src="${escapeHtml(mediaUrl(value.media.url, attachments))}">`;
    case ComponentType.MediaGallery: {
      const pictures = value.items.map((item) => {
        const picture = `<img alt="${escapeHtml(item.description ?? '')}" src="${escapeHtml(mediaUrl(item.media.url, attachments))}">`;
        return item.spoiler ? hidden(picture) : picture;
      });
      return gallery(pictures);
    }
    case ComponentType.File:
      return file(value.file.url, attachments);
    case ComponentType.ActionRow:
      return `<div class="action-row">${value.components.map((child) => component(child, names, attachments, open)).join('')}</div>`;
    case ComponentType.Button:
      return button(value, names);
    case ComponentType.StringSelect:
    case ComponentType.UserSelect:
    case ComponentType.RoleSelect:
    case ComponentType.MentionableSelect:
    case ComponentType.ChannelSelect:
      return select(value, names, value.custom_id === open);
    default:
      return `<div class="unknown">component type ${(value as { type: number }).type}</div>`;
  }
}

/** A message's body as Discord's API has it: its text, Components V2 or not, and its components. */
export interface MessageBody {
  content?: string;
  flags?: number;
  components?: APIMessageTopLevelComponent[];
  embeds?: APIEmbed[];
  sticker_ids?: string[];
  poll?: RESTAPIPoll;
  attachments?: { id: string | number; filename: string; duration_secs?: number; waveform?: string }[];
}

/** A message's own text, under its author's name and as wide as the message. */
export const messageText = (body: MessageBody, names: Names) => (body.content ? `<div class="markup">${markdown(body.content, names)}</div>` : '');

/** A message's embeds and components, under its text, as wide as they need to be: embeds first, like Discord shows them. */
const RADIO_OUTLINE =
  '<svg class="poll-radio" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"/></svg>';

/** A poll as Discord shows it before anyone votes: the question, the answers to pick from, and how long it has left. */
function poll(value: RESTAPIPoll, names: Names): string {
  const answers = value.answers
    .map(
      ({ poll_media: media }) =>
        `<div class="poll-answer">${emoji(media.emoji, names)}<div class="poll-label">${inline(media.text ?? '', names)}</div>${RADIO_OUTLINE}</div>`,
    )
    .join('');
  const prompt = value.allow_multiselect ? 'Select one or more answers' : 'Select one answer';
  // Discord counts down from the hour it was made, so a poll of a day has 23h left right away
  const hours = (value.duration ?? 24) - 1;
  const left = hours >= 24 ? `${Math.floor(hours / 24)}d left` : `${hours}h left`;
  return `<div class="poll"><div class="poll-question">${inline(value.question.text ?? '', names)}</div><div class="poll-prompt">${prompt}</div><div class="poll-answers">${answers}</div><div class="poll-bar"><div class="poll-details"><span class="poll-link">0 votes</span><span class="poll-left">${left}</span></div><span class="poll-link">Show results</span><div class="poll-vote">Vote</div></div></div>`;
}

const PICTURE = /\.(png|jpe?g|gif|webp|avif)$/i;
const VIDEO = /\.(mp4|webm|mov|mkv)$/i;

const PLAY =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.25 3.35C7.87 2.45 6 3.38 6 4.96v14.08c0 1.58 1.87 2.5 3.25 1.61l10.85-7.04a1.9 1.9 0 0 0 0-3.22L9.25 3.35Z"/></svg>';

/**
 * A video's first frame as a picture, which Chromium can't take from most videos itself (it has no H.264). Only when
 * ffmpeg is installed; without it the video is an empty box of the usual shape.
 */
function videoPoster(data: string): string | undefined {
  if (!Bun.which('ffmpeg')) return undefined;
  const video = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
  const frame = Bun.spawnSync(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'], {
    stdin: video,
  });
  return frame.success && frame.stdout.length ? `data:image/png;base64,${frame.stdout.toString('base64')}` : undefined;
}

/** A video as Discord shows it before it plays: its first frame with a play button in the middle. */
function video(data: string): string {
  const poster = videoPoster(data);
  const frame = poster ? `<img alt="" src="${poster}">` : '<div class="video-blank"></div>';
  return `<div class="video">${frame}<div class="video-cover"><div class="video-play">${PLAY}</div></div></div>`;
}

const VOLUME =
  '<svg class="voice-volume" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3a1 1 0 0 0-1-1h-.06a1 1 0 0 0-.74.32L5.92 7H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2.92l4.28 4.68a1 1 0 0 0 .74.32H11a1 1 0 0 0 1-1V3ZM15.1 20.75c-.58.14-1.1-.33-1.1-.92v-.03c0-.5.37-.92.85-1.05a7 7 0 0 0 0-13.5A1.11 1.11 0 0 1 14 4.2v-.03c0-.6.52-1.06 1.1-.92a9 9 0 0 1 0 17.5Z"/><path fill="currentColor" d="M15.16 16.51c-.57.28-1.16-.2-1.16-.83v-.14c0-.43.28-.8.63-1.02a3 3 0 0 0 0-5.04c-.35-.23-.63-.6-.63-1.02v-.14c0-.63.59-1.1 1.16-.83a5 5 0 0 1 0 9.02Z"/></svg>';

/** Discord's waveform: as wide as the message is long, between 40px at half a second and 294px at 45 seconds. */
export function waveformWidth(seconds: number): number {
  const width = seconds <= 0.5 ? 40 : seconds >= 45 ? 294 : ((seconds - 0.5) / 44.5) * 254 + 40;
  return 6 * Math.floor((width + 4) / 6) - 4;
}

/** The bars of a voice message's waveform, one every 6px, from its samples (a byte each, base64), padded or averaged to fit. */
function waveform(samples: string | undefined, seconds: number): string {
  const width = waveformWidth(seconds);
  const count = Math.floor((width + 4) / 6);
  const values = [...Buffer.from(samples ?? '', 'base64')].map((byte) => byte / 255);
  const bars = Array.from({ length: count }, (_, i) => {
    if (values.length <= count) return values[i] ?? 0;
    const bucket = values.slice(Math.floor((i * values.length) / count), Math.floor(((i + 1) * values.length) / count));
    return bucket.reduce((sum, value) => sum + value, 0) / bucket.length;
  });
  const rects = bars.map((value, i) => {
    const height = 22 * value + 2;
    return `<rect x="${6 * i}" y="${(32 - height) / 2}" width="2" height="${height}" rx="1"/>`;
  });
  return `<svg class="voice-wave" width="${width}" height="32" viewBox="0 0 ${width} 32" aria-hidden="true">${rects.join('')}</svg>`;
}

/** A voice message, before it plays: the play button, its waveform, how long it is, the speed and the volume. */
function voice(meta: { duration_secs?: number; waveform?: string }): string {
  const seconds = meta.duration_secs ?? 0;
  const shown = Math.ceil(seconds);
  const length = `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}`;
  return `<div class="voice"><div class="voice-play">${PLAY}</div>${waveform(meta.waveform, seconds)}<div class="voice-length">${length}</div><div class="voice-rate"><div>1X</div></div>${VOLUME}</div>`;
}

const TEXT = /\.(txt|log|md|json|csv|ya?ml|toml|ini|xml|html|css|js|ts|py|sh)$/i;

const TEXT_FILE_ICONS = [
  [
    'language',
    'M9.6 7.8 4 12l5.6 4.2a1 1 0 0 1 .4.8v1.98c0 .21-.24.33-.4.2l-8.1-6.4a1 1 0 0 1 0-1.56l8.1-6.4c.16-.13.4-.01.4.2V7a1 1 0 0 1-.4.8ZM14.4 7.8 20 12l-5.6 4.2a1 1 0 0 0-.4.8v1.98c0 .21.24.33.4.2l8.1-6.4a1 1 0 0 0 0-1.56l-8.1-6.4a.25.25 0 0 0-.4.2V7a1 1 0 0 0 .4.8Z',
  ],
  [
    'open',
    'M14 3a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 1 1-2 0V5.41l-5.3 5.3a1 1 0 0 1-1.4-1.42L18.58 4H15a1 1 0 0 1-1-1ZM5.41 20H9a1 1 0 1 1 0 2H3a1 1 0 0 1-1-1v-6a1 1 0 1 1 2 0v3.59l5.3-5.3a1 1 0 0 1 1.4 1.42L5.42 20Z',
  ],
  ['more', 'M4 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'],
]
  .map(
    ([kind, path]) => `<svg class="text-file-${kind}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${path}"/></svg>`,
  )
  .join('');

/** A text file's size as its preview gives it, in whole kilobytes rounded up. */
const textFileSize = (bytes: number) => `${Math.max(1, Math.ceil(bytes / 1024))} KB`;

/** A text file as Discord previews it: its first lines, then its name, size and buttons to change the language, open and more. */
function textFile(name: string, data: string): string {
  const bytes = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
  const footer = `<div class="text-file-footer"><div class="text-file-about"><div class="text-file-name">${escapeHtml(name)}</div><div class="text-file-size">${textFileSize(bytes.length)}</div></div><div class="text-file-gap"></div>${TEXT_FILE_ICONS}</div>`;
  return `<div class="text-file"><div class="text-file-inner"><div class="text-file-body"><pre><code>${escapeHtml(bytes.toString('utf8'))}</code></pre></div>${footer}</div></div>`;
}

/**
 * The files of a message without components that nothing in it shows, like a picture an embed doesn't use, as Discord
 * shows them under the text: the pictures in a gallery, the other files as cards.
 */
function plainAttachments(body: MessageBody, attachments: Attachments): string[] {
  if ((body.flags ?? 0) & MessageFlags.IsComponentsV2) return [];
  const used = JSON.stringify([body.embeds, body.components]);
  const names = Object.keys(attachments).filter((name) => !used.includes(`attachment://${name}`));
  // A file whose name starts with SPOILER_ is behind a spoiler, which is how Discord marks them
  const isMedia = (name: string) => PICTURE.test(name) || VIDEO.test(name);
  const pictures = names.filter(isMedia).map((name) => {
    const item = VIDEO.test(name) ? video(attachments[name]!) : `<img alt="" src="${attachments[name]}">`;
    return name.startsWith('SPOILER_') ? hidden(item) : item;
  });
  // A voice message is its one audio file, which Discord plays in place
  if ((body.flags ?? 0) & MessageFlags.IsVoiceMessage) {
    const meta = body.attachments?.find((attachment) => names.includes(attachment.filename)) ?? {};
    return [voice(meta)];
  }
  return [
    ...(pictures.length ? [gallery(pictures, true)] : []),
    ...names.filter((name) => !isMedia(name)).map((name) => (TEXT.test(name) ? textFile(name, attachments[name]!) : file(`attachment://${name}`, attachments))),
  ];
}

export function messageComponents(body: MessageBody, names: Names, attachments: Attachments, open?: string): string {
  const parts = [
    ...(body.sticker_ids ?? []).map((id) => `<img class="sticker" alt="" src="https://media.discordapp.net/stickers/${escapeHtml(id)}.png?size=160">`),
    ...plainAttachments(body, attachments),
    ...(body.embeds ?? []).map((value) => embed(value, names, (url) => mediaUrl(url, attachments))),
    ...(body.components ?? []).map((child) => component(child, names, attachments, open)),
  ];
  // A poll is as wide as the message allows, so it sits outside the components, which are only as wide as they need
  const pollBox = body.poll ? poll(body.poll, names) : '';
  return pollBox + (parts.length ? `<div class="components">${parts.join('')}</div>` : '');
}
