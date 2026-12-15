import { Fragment, type ReactNode } from 'react';

import { MEMBER, SAMPLE_NOW, type Server } from '@/lib/sample';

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

function formatDate(seconds: number, style: string) {
  if (style !== 'R') return new Intl.DateTimeFormat('en', { ...DATE_FORMATS[style], timeZone: 'UTC' }).format(seconds * 1000);
  const ago = seconds - SAMPLE_NOW / 1000;
  const [unit, length] = RELATIVE_UNITS.find(([, size]) => Math.abs(ago) >= size) ?? ['minute', 60];
  return new Intl.RelativeTimeFormat('en', { numeric: 'always' }).format(Math.trunc(ago / length), unit);
}

const Mention = ({ children }: { children: ReactNode }) => (
  <span className='rounded-sm bg-discord-mention px-0.5 font-medium text-discord-mention-text'>{children}</span>
);

type Rule = [pattern: RegExp, render: (match: RegExpExecArray, server: Server) => ReactNode];

// The first that matches earliest in the text wins, so longer marks come before shorter ones
const RULES: Rule[] = [
  [/\\([\\*_~`|{])/, (match) => match[1]],
  [/`([^`]+)`/, (match) => <code className='rounded-sm bg-discord-code px-1 py-0.5 font-mono text-sm'>{match[1]}</code>],
  [/\*\*(.+?)\*\*/, (match, server) => <strong className='font-bold'>{inline(match[1], server)}</strong>],
  [/__(.+?)__/, (match, server) => <u>{inline(match[1], server)}</u>],
  [/~~(.+?)~~/, (match, server) => <s>{inline(match[1], server)}</s>],
  [/\|\|(.+?)\|\|/, (match, server) => <span className='rounded-sm bg-discord-grey px-0.5'>{inline(match[1], server)}</span>],
  [/\*(\S|\S.*?\S)\*/, (match, server) => <em>{inline(match[1], server)}</em>],
  [/\b_(\S|\S.*?\S)_\b/, (match, server) => <em>{inline(match[1], server)}</em>],
  [/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/, (match, server) => <span className='text-discord-link'>{inline(match[1], server)}</span>],
  [/https?:\/\/\S+/, (match) => <span className='break-all text-discord-link'>{match[0]}</span>],
  [/<@(\d+)>/, (match) => <Mention>@{match[1] === MEMBER.id ? MEMBER.name : 'unknown-user'}</Mention>],
  [/<#(\d+)>/, (match, server) => <Mention>#{server.channels.find((channel) => channel.id === match[1])?.name ?? 'unknown'}</Mention>],
  [/<t:(\d+):(\w)>/, (match) => <span className='rounded-sm bg-discord-code px-0.5'>{formatDate(Number(match[1]), match[2])}</span>],
];

function inline(text: string, server: Server): ReactNode {
  const parts: ReactNode[] = [];
  let rest = text;
  while (rest) {
    let first: { match: RegExpExecArray; render: Rule[1] } | null = null;
    for (const [pattern, render] of RULES) {
      const match = pattern.exec(rest);
      if (match && (!first || match.index < first.match.index)) first = { match, render };
    }
    if (!first) break;
    parts.push(rest.slice(0, first.match.index), first.render(first.match, server));
    rest = rest.slice(first.match.index + first.match[0].length);
  }
  parts.push(rest);
  return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>);
}

const HEADING_SIZES = ['text-2xl', 'text-xl', 'text-base'];

function line(text: string, server: Server): ReactNode {
  const heading = /^(#{1,3}) +(.+)/.exec(text);
  if (heading)
    return <div className={`my-1 leading-tight font-bold text-discord-heading ${HEADING_SIZES[heading[1].length - 1]}`}>{inline(heading[2], server)}</div>;
  const small = /^-# +(.+)/.exec(text);
  if (small) return <div className='text-xs text-discord-muted'>{inline(small[1], server)}</div>;
  const item = /^[-*] +(.+)/.exec(text);
  if (item) {
    return (
      <div className='flex gap-2 pl-2'>
        <span aria-hidden>•</span>
        <span className='min-w-0'>{inline(item[1], server)}</span>
      </div>
    );
  }
  const quote = /^> +(.+)/.exec(text);
  if (quote) return <div className='border-l-4 border-discord-grey pl-3'>{inline(quote[1], server)}</div>;
  // An empty line keeps its height
  return <div>{text ? inline(text, server) : '​'}</div>;
}

export function Markdown({ text, server }: { text: string; server: Server }) {
  return text.split('\n').map((entry, index) => <Fragment key={index}>{line(entry, server)}</Fragment>);
}
