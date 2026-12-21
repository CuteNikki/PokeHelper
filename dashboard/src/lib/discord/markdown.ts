// Made by `bun run site-code` in the bot's folder from src/scripts/preview/markdown.ts. Don't change it here.
/**
 * Discord's markdown as HTML, for the message previews: headings, small text, quotes, lists, code, bold and the rest, links,
 * mentions, timestamps and emojis. Close to how Discord reads it, not a full copy of its parser.
 */

/** What mentions and emojis stand for, which the message itself only has IDs of. */
export interface Names {
  users: Record<string, { name: string; color?: string; bot?: boolean; avatar?: string }>;
  channels: Record<string, string>;
  roles: Record<string, { name: string; color?: string }>;
  /** Commands by ID, like `giveaway`. */
  commands: Record<string, string>;
  /** Custom emojis by ID, as a picture's URL. */
  emojis: Record<string, string>;
  /** The locale and time zone timestamps are shown in, like `en-GB` and `Europe/Berlin`. */
  locale: string;
  timeZone: string;
}

export const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const HASH_ICON =
  '<svg class="channel-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10.99 3.16A1 1 0 1 0 9 2.84L8.15 8H4a1 1 0 0 0 0 2h3.82l-.67 4H3a1 1 0 1 0 0 2h3.82l-.8 4.84a1 1 0 0 0 1.97.32L8.85 16h4.97l-.8 4.84a1 1 0 0 0 1.97.32l.86-5.16H20a1 1 0 1 0 0-2h-3.82l.67-4H21a1 1 0 1 0 0-2h-3.82l.8-4.84a1 1 0 1 0-1.97-.32L15.15 8h-4.97l.8-4.84ZM14.15 14l.67-4H9.85l-.67 4h4.97Z" clip-rule="evenodd"/></svg>';

/** An emoji on its own, like a reaction's: a custom one, as `<:name:id>` or as `name:id` like in a reaction's URL, or a unicode one. */
export function emojiImage(emoji: string, names: Names): string {
  // Written in full, <a:name:id> or <:name:id>, or as reactions are, name:id
  const custom = /^<?(?:(a)?:)?(\w+):(\d+)>?$/.exec(emoji);
  if (!custom) return twemoji(emoji);
  const url = names.emojis[custom[3]!] ?? `https://cdn.discordapp.com/emojis/${custom[3]}.${custom[1] ? 'gif' : 'png'}`;
  return `<img class="emoji" alt=":${escapeHtml(custom[2]!)}:" src="${escapeHtml(url)}">`;
}

/** Where Twemoji's pictures are, by file name. The website's copy of this file serves its own. */
const TWEMOJI = '/emoji/';

/** Where the Twemoji picture of a unicode emoji is, the picture Discord shows it as. */
export function twemojiUrl(emoji: string): string {
  const points = [...emoji].map((char) => char.codePointAt(0)!.toString(16));
  // Twemoji's file names leave out the variation selector, unless the emoji has a zero width joiner
  const name = (emoji.includes('‍') ? points : points.filter((point) => point !== 'fe0f')).join('-');
  return `${TWEMOJI}${name}.svg`;
}

/** A unicode emoji as Twemoji. */
const twemoji = (emoji: string) => `<img class="emoji" alt="${escapeHtml(emoji)}" src="${twemojiUrl(emoji)}">`;

const EMOJI = /\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*|[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]️⃣/uy;

const TIMESTAMP_STYLES: Record<string, Intl.DateTimeFormatOptions> = {
  t: { timeStyle: 'short' },
  T: { timeStyle: 'medium' },
  d: { dateStyle: 'short' },
  D: { dateStyle: 'long' },
  f: { dateStyle: 'long', timeStyle: 'short' },
  F: { dateStyle: 'full', timeStyle: 'short' },
  s: { dateStyle: 'short', timeStyle: 'short' },
  S: { dateStyle: 'short', timeStyle: 'medium' },
};

/** The words of {@link relative} in German, as moment.js has them after "in" and "vor", which take the dative. */
const GERMAN: Record<string, string> = {
  'a few seconds': 'ein paar Sekunden',
  'a minute': 'einer Minute',
  minutes: 'Minuten',
  'an hour': 'einer Stunde',
  hours: 'Stunden',
  'a day': 'einem Tag',
  days: 'Tagen',
  'a month': 'einem Monat',
  months: 'Monaten',
  'a year': 'einem Jahr',
  years: 'Jahren',
};

function inGerman(words: string): string {
  const [count, unit] = words.split(' ') as [string, string];
  return GERMAN[words] ?? `${count} ${GERMAN[unit] ?? unit}`;
}

/** How long `seconds` is in words, rounded the way Discord's client (moment.js) does it, like "a few seconds" or "a month". */
function relative(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  const months = Math.round(days / 30.4);
  const years = Math.round(months / 12);
  if (seconds < 45) return 'a few seconds';
  if (minutes <= 1) return 'a minute';
  if (minutes < 45) return `${minutes} minutes`;
  if (hours <= 1) return 'an hour';
  if (hours < 22) return `${hours} hours`;
  if (days <= 1) return 'a day';
  if (days < 26) return `${days} days`;
  if (months <= 1) return 'a month';
  if (months < 11) return `${months} months`;
  if (years <= 1) return 'a year';
  return `${years} years`;
}

/** A timestamp like Discord shows it: relative like "in 2 days" (in English), or the date and time in the reader's language. */
export function formatTimestamp(seconds: number, style: string, names: Pick<Names, 'locale' | 'timeZone'>, now = Date.now()): string {
  const date = new Date(seconds * 1000);
  // Too far from now for a date, which Discord shows like this too
  if (Number.isNaN(date.getTime())) return 'Invalid Date';
  if (style === 'R') {
    const diff = (date.getTime() - now) / 1000;
    const words = relative(Math.abs(diff));
    if (names.locale.startsWith('de')) return diff > 0 ? `in ${inGerman(words)}` : `vor ${inGerman(words)}`;
    return diff > 0 ? `in ${words}` : `${words} ago`;
  }
  return new Intl.DateTimeFormat(names.locale, { ...(TIMESTAMP_STYLES[style] ?? TIMESTAMP_STYLES.f), timeZone: names.timeZone }).format(date);
}

interface InlineRule {
  pattern: RegExp;
  render: (match: RegExpExecArray, names: Names) => string;
}

/** The inline rules, tried in order at each place in the text. All are sticky, so they only match right there. */
const INLINE: InlineRule[] = [
  { pattern: /\\([^\sa-zA-Z0-9])/y, render: (m) => escapeHtml(m[1]!) },
  {
    pattern: /```(?:([a-z0-9_+-]+)\n)?\n?([\s\S]*?)```/iy,
    render: (m) => {
      // The language, like `js`, for highlight.ts to colour it by
      const language = m[1] ? ` data-language="${escapeHtml(m[1].toLowerCase())}"` : '';
      return `<pre><code class="block"${language}>${escapeHtml(m[2]!.replace(/\n$/, ''))}</code></pre>`;
    },
  },
  { pattern: /``([^`][\s\S]*?)``|`([^`]+)`/y, render: (m) => `<code class="inline">${escapeHtml((m[1] ?? m[2])!.trim())}</code>` },
  { pattern: /\*\*([\s\S]+?)\*\*(?!\*)/y, render: (m, names) => `<strong>${inline(m[1]!, names)}</strong>` },
  { pattern: /__([\s\S]+?)__(?!_)/y, render: (m, names) => `<u>${inline(m[1]!, names)}</u>` },
  { pattern: /\*(?=\S)([\s\S]+?)(?<=\S)\*(?!\*)/y, render: (m, names) => `<em>${inline(m[1]!, names)}</em>` },
  { pattern: /(?<![a-zA-Z0-9])_([\s\S]+?)_(?![a-zA-Z0-9_])/y, render: (m, names) => `<em>${inline(m[1]!, names)}</em>` },
  { pattern: /~~([\s\S]+?)~~/y, render: (m, names) => `<s>${inline(m[1]!, names)}</s>` },
  { pattern: /\|\|([\s\S]+?)\|\|/y, render: (m, names) => `<span class="spoiler"><span class="spoiler-text">${inline(m[1]!, names)}</span></span>` },
  {
    pattern: /\[([^\]\n]+)\]\(<?(https?:\/\/[^\s)>]+)>?(?:\s+"[^"]*")?\)/y,
    render: (m, names) => `<a href="${escapeHtml(m[2]!)}">${inline(m[1]!, names)}</a>`,
  },
  { pattern: /<(https?:\/\/[^\s>]+)>/y, render: (m) => `<a href="${escapeHtml(m[1]!)}">${escapeHtml(m[1]!)}</a>` },
  { pattern: /https?:\/\/[^\s<]+[^\s<.,:;"')\]]/y, render: (m) => `<a href="${escapeHtml(m[0])}">${escapeHtml(m[0])}</a>` },
  {
    pattern: /<@!?(\d+)>/y,
    render: (m, names) => {
      const user = names.users[m[1]!];
      return `<span class="mention">@${escapeHtml(user?.name ?? 'unknown-user')}</span>`;
    },
  },
  {
    pattern: /<@&(\d+)>/y,
    render: (m, names) => {
      const role = names.roles[m[1]!];
      const style = role?.color ? ` style="--role-color:${role.color}"` : '';
      return `<span class="mention${role?.color ? ' role' : ''}"${style}>@${escapeHtml(role?.name ?? 'deleted-role')}</span>`;
    },
  },
  {
    pattern: /<#(\d+)>/y,
    render: (m, names) => `<span class="mention channel">${HASH_ICON}${escapeHtml(names.channels[m[1]!] ?? 'unknown')}</span>`,
  },
  { pattern: /<\/([\w -]+):(\d+)>/y, render: (m) => `<span class="mention command">/${escapeHtml(m[1]!)}</span>` },
  {
    pattern: /<t:(-?\d+)(?::([tTdDfFsSR]))?>/y,
    render: (m, names) => `<span class="timestamp">${escapeHtml(formatTimestamp(Number(m[1]), m[2] ?? 'f', names))}</span>`,
  },
  {
    pattern: /<(a?):(\w+):(\d+)>/y,
    render: (m, names) => {
      const url = names.emojis[m[3]!] ?? `https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? 'gif' : 'png'}`;
      return `<img class="emoji" alt=":${escapeHtml(m[2]!)}:" src="${escapeHtml(url)}">`;
    },
  },
  { pattern: /@(everyone|here)/y, render: (m) => `<span class="mention">@${m[1]}</span>` },
  { pattern: EMOJI, render: (m) => twemoji(m[0]) },
];

/** Text without the block rules: bold, links, mentions and the rest. */
export function inline(text: string, names: Names): string {
  let html = '';
  let plain = '';
  let index = 0;
  outer: while (index < text.length) {
    for (const rule of INLINE) {
      rule.pattern.lastIndex = index;
      const match = rule.pattern.exec(text);
      if (match && match[0].length > 0) {
        html += escapeHtml(plain) + rule.render(match, names);
        plain = '';
        index += match[0].length;
        continue outer;
      }
    }
    plain += text[index];
    index++;
  }
  return html + escapeHtml(plain);
}

/** Whether a line starts a block of its own, which ends the text before it. */
const HEADING = /^(#{1,3}) +(.+)$/;
const SUBTEXT = /^-# +(.+)$/;
const QUOTE = /^> ?(.*)$/;
const LIST_ITEM = /^( *)([-*]|\d+\.) +(.*)$/;

/** A whole text, with its headings, small text, quotes and lists, as HTML. */
export function markdown(text: string, names: Names): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    // An empty line still takes a line's height, like the newline Discord keeps after a code block
    if (paragraph.length) out.push(`<span class="line">${inline(paragraph.join('\n') || '\n', names)}</span>`);
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;

    // A code block can span lines and holds them as they are
    if (line.trimStart().startsWith('```')) {
      const end = lines.findIndex((other, j) => j > i && other.includes('```'));
      if (end !== -1 || line.trim().length > 3) {
        const last = end === -1 ? i : end;
        flush();
        out.push(inline(lines.slice(i, last + 1).join('\n'), names));
        i = last;
        // Discord keeps the newline after the closing fence as text, so whatever follows starts with an empty line
        if (i + 1 < lines.length) paragraph.push('');
        continue;
      }
    }

    if (line.startsWith('>>> ')) {
      flush();
      out.push(
        `<div class="quote"><div class="quote-bar"></div><blockquote>${markdown([line.slice(4), ...lines.slice(i + 1)].join('\n'), names)}</blockquote></div>`,
      );
      break;
    }

    const quote = QUOTE.exec(line);
    if (quote) {
      flush();
      const quoted = [quote[1]!];
      while (i + 1 < lines.length && QUOTE.test(lines[i + 1]!)) quoted.push(QUOTE.exec(lines[++i]!)![1]!);
      out.push(`<div class="quote"><div class="quote-bar"></div><blockquote>${markdown(quoted.join('\n'), names)}</blockquote></div>`);
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      const level = heading[1]!.length;
      out.push(`<h${level}>${inline(heading[2]!, names)}</h${level}>`);
      continue;
    }

    const subtext = SUBTEXT.exec(line);
    if (subtext) {
      flush();
      out.push(`<small>${inline(subtext[1]!, names)}</small>`);
      continue;
    }

    if (LIST_ITEM.test(line)) {
      flush();
      const items: string[] = [line];
      while (i + 1 < lines.length && (LIST_ITEM.test(lines[i + 1]!) || /^ {2,}\S/.test(lines[i + 1]!))) items.push(lines[++i]!);
      out.push(list(items, names));
      continue;
    }

    paragraph.push(line);
  }
  flush();
  return out.join('');
}

/** List lines as nested lists, by their indentation. */
function list(lines: string[], names: Names): string {
  const first = LIST_ITEM.exec(lines[0]!)!;
  const indent = first[1]!.length;
  const ordered = /\d/.test(first[2]!);
  const items: { text: string; children: string[] }[] = [];
  for (const line of lines) {
    const match = LIST_ITEM.exec(line);
    const item = items.at(-1);
    if (match && match[1]!.length <= indent) items.push({ text: match[3]!, children: [] });
    // A nested item, or a line of the nested item before it
    else if (match || item?.children.length) item?.children.push(line);
    // Another line of the item, without its indent
    else if (item) item.text += `\n${line.trimStart()}`;
  }
  const tag = ordered ? 'ol' : 'ul';
  const startAt = parseInt(first[2]!, 10);
  // Discord makes room for the widest number: its digits are in --total-characters
  const start = ordered ? ` start="${startAt}" style="--total-characters:${String(startAt + items.length - 1).length}"` : '';
  const body = items.map((item) => `<li>${inline(item.text, names)}${item.children.length ? list(item.children, names) : ''}</li>`).join('');
  return `<${tag}${start}>${body}</${tag}>`;
}
