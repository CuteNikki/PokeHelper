import { Fragment, type ReactNode } from 'react';

import { LocalTime } from '@/components/local-time';
import type { MessageData } from '@/lib/placeholders';

/** Discord's formatting, close to how Discord shows it: headings, small text, lists, quotes, code, links, mentions and dates. */

const DATE_FORMATS: Record<string, Intl.DateTimeFormatOptions> = {
  t: { timeStyle: 'short' },
  d: { dateStyle: 'short' },
  D: { dateStyle: 'long' },
  f: { dateStyle: 'long', timeStyle: 'short' },
  F: { dateStyle: 'full', timeStyle: 'short' },
};
const DAY_SECONDS = 24 * 60 * 60;
const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * DAY_SECONDS],
  ['month', 30 * DAY_SECONDS],
  ['day', DAY_SECONDS],
  ['hour', 60 * 60],
];

function relativeTime(seconds: number, now: number) {
  const ago = seconds - now / 1000;
  const [unit, length] = RELATIVE_UNITS.find(([, size]) => Math.abs(ago) >= size) ?? ['minute', 60];
  return new Intl.RelativeTimeFormat('en', { numeric: 'always' }).format(Math.trunc(ago / length), unit);
}

const nameOf = (items: ({ id: string; name: string } | null)[], id: string) => items.find((item) => item?.id === id)?.name;

const Mention = ({ children }: { children: ReactNode }) => (
  <span className='rounded-sm bg-discord-mention px-0.5 font-medium text-discord-mention-text'>{children}</span>
);

const Emoji = ({ name, id }: { name: string; id: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
  <img
    src={`https://cdn.discordapp.com/emojis/${id}.webp?size=48&animated=true`}
    alt={`:${name}:`}
    className='inline size-[1.375em] object-contain align-bottom'
  />
);

type Rule = [pattern: RegExp, render: (match: RegExpExecArray, data: MessageData) => ReactNode];

// The first that matches earliest in the text wins, so longer marks come before shorter ones
const RULES: Rule[] = [
  [/\\([\\*_~`|{])/, (match) => match[1]],
  [/`([^`]+)`/, (match) => <code className='rounded-sm bg-discord-code px-1 py-0.5 font-mono text-sm'>{match[1]}</code>],
  [/\*\*(.+?)\*\*/, (match, data) => <strong className='font-bold'>{inline(match[1], data)}</strong>],
  [/__(.+?)__/, (match, data) => <u>{inline(match[1], data)}</u>],
  [/~~(.+?)~~/, (match, data) => <s>{inline(match[1], data)}</s>],
  [/\|\|(.+?)\|\|/, (match, data) => <span className='rounded-sm bg-discord-grey px-0.5'>{inline(match[1], data)}</span>],
  [/\*(\S|\S.*?\S)\*/, (match, data) => <em>{inline(match[1], data)}</em>],
  [/\b_(\S|\S.*?\S)_\b/, (match, data) => <em>{inline(match[1], data)}</em>],
  [/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/, (match, data) => <span className='text-discord-link'>{inline(match[1], data)}</span>],
  [/https?:\/\/\S+/, (match) => <span className='break-all text-discord-link'>{match[0]}</span>],
  [/<@(\d+)>/, (match, { server }) => <Mention>@{nameOf([server.member, server.owner], match[1]) ?? 'unknown-user'}</Mention>],
  [/<#(\d+)>/, (match, { server }) => <Mention>#{nameOf(server.channels, match[1]) ?? 'unknown'}</Mention>],
  [/<@&(\d+)>/, (match, { server }) => <Mention>@{nameOf(server.roles, match[1]) ?? 'unknown-role'}</Mention>],
  [/<a?:(\w+):(\d+)>/, (match) => <Emoji name={match[1]} id={match[2]} />],
  [
    /<t:(\d+):(\w)>/,
    (match, { now }) => (
      <span className='rounded-sm bg-discord-code px-0.5'>
        {match[2] === 'R' ? relativeTime(Number(match[1]), now) : <LocalTime time={Number(match[1]) * 1000} format={DATE_FORMATS[match[2]]} />}
      </span>
    ),
  ],
];

function inline(text: string, data: MessageData): ReactNode {
  const parts: ReactNode[] = [];
  let rest = text;
  while (rest) {
    let first: { match: RegExpExecArray; render: Rule[1] } | null = null;
    for (const [pattern, render] of RULES) {
      const match = pattern.exec(rest);
      if (match && (!first || match.index < first.match.index)) first = { match, render };
    }
    if (!first) break;
    parts.push(rest.slice(0, first.match.index), first.render(first.match, data));
    rest = rest.slice(first.match.index + first.match[0].length);
  }
  parts.push(rest);
  return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>);
}

const HEADING_SIZES = ['text-2xl', 'text-xl', 'text-base'];

function line(text: string, data: MessageData): ReactNode {
  const heading = /^(#{1,3}) +(.+)/.exec(text);
  if (heading)
    return <div className={`my-1 leading-tight font-bold text-discord-heading ${HEADING_SIZES[heading[1].length - 1]}`}>{inline(heading[2], data)}</div>;
  const small = /^-# +(.+)/.exec(text);
  if (small) return <div className='text-xs text-discord-muted'>{inline(small[1], data)}</div>;
  const item = /^[-*] +(.+)/.exec(text);
  if (item) {
    return (
      <div className='flex gap-2 pl-2'>
        <span aria-hidden>•</span>
        <span className='min-w-0'>{inline(item[1], data)}</span>
      </div>
    );
  }
  const quote = /^> +(.+)/.exec(text);
  if (quote) return <div className='border-l-4 border-discord-grey pl-3'>{inline(quote[1], data)}</div>;
  // An empty line keeps its height
  return <div>{text ? inline(text, data) : '​'}</div>;
}

export function Markdown({ text, data }: { text: string; data: MessageData }) {
  return text.split('\n').map((entry, index) => <Fragment key={index}>{line(entry, data)}</Fragment>);
}
