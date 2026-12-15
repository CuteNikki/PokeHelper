'use client';

import { Hash } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type KeyboardEvent, type ReactNode, type Ref, useId, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { RoleName } from '@/components/editor/role-name';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { useTimeZone } from '@/components/local-time';
import { formatTimestamp } from '@/lib/discord/markdown';
import { mentionRanges } from '@/lib/mentions';
import { isKnownPlaceholder, type MessageData, PLACEHOLDER_NAMES, PLACEHOLDER_PATTERN } from '@/lib/placeholders';

/** What the toolbar does to the text that's being written. */
export interface TextActions {
  focus: () => void;
  /** Put marks like ** around what's selected. */
  wrap: (mark: string) => void;
  insert: (text: string) => void;
}

interface TextFieldProps {
  ref: Ref<TextActions>;
  text: string;
  data: MessageData;
  /** Whether it takes the focus when it's shown, like when it was just added. */
  autoFocus?: boolean;
  onChange: (text: string) => void;
}

/** A placeholder that's being typed, up to the cursor, with the style after its colon once that's typed. */
const TYPING = /\{([\w.]*)(?::(\w*))?$/;
/** A placeholder filled in as one of Discord's timestamps, which the suggestions show like Discord would. */
const TIMESTAMP = /^<t:(-?\d+):(\w)>$/;

/**
 * A channel or role being written by name, up to the cursor. Not in the middle of a word, like in an email, or right after another #,
 * like in a heading.
 */
const MENTION = /(?<![\p{L}\p{N}_#@])([#@])([^\s#@]*)$/u;
/** The rest of what's being written after the cursor, which a suggestion replaces too. */
const PLACEHOLDER_REST = /^[\w.]*(?::\w*)?\}?/;
const MENTION_REST = /^[^\s#@]*/;

interface Suggestion {
  key: string;
  /** What it puts in the text. */
  value: string;
  label: ReactNode;
  description?: string;
  /** How it looks, for a style. */
  example?: string;
  /** Whether it's a placeholder that takes styles, which are offered once a colon is typed after it. */
  takesStyles?: boolean;
}

/** What's being written at the cursor, with what it could be. */
interface Typing {
  start: number;
  rest: RegExp;
  /** What the list is, for screen readers. */
  kind: 'placeholders' | 'channels' | 'roles';
  suggestions: Suggestion[];
}

/** Ones that start with what's typed first, then ones that have it somewhere. */
function matching<T>(items: T[], query: string, nameOf: (item: T) => string) {
  const search = query.toLowerCase();
  const startsWith = (item: T) => nameOf(item).toLowerCase().startsWith(search);
  return items.filter((item) => nameOf(item).toLowerCase().includes(search)).toSorted((a, b) => Number(startsWith(b)) - Number(startsWith(a)));
}

const placeholder = (value: string, rest: Omit<Suggestion, 'key' | 'value' | 'label'>): Suggestion => ({
  key: value,
  value: `{${value}}`,
  label: <span className='block font-mono text-xs'>{`{${value}}`}</span>,
  ...rest,
});

/** The styles a placeholder takes besides the plain one, by what the bot filled it with in each, in lower case. */
const stylesOf = (name: string, data: MessageData) => Object.keys(data.placeholders[name] ?? {}).filter((style) => style !== '');

function placeholderSuggestions([, query, styleQuery]: RegExpExecArray, data: MessageData, example: (filled: string) => string): Suggestion[] {
  if (styleQuery !== undefined) {
    // The style names as the reference writes them, like dateLong, in its order
    const styles = Object.keys(data.descriptions.styles).filter((style) => stylesOf(query, data).includes(style.toLowerCase()));
    return styles
      .filter((style) => style.toLowerCase().startsWith(styleQuery.toLowerCase()))
      .map((style) =>
        placeholder(`${query}:${style}`, {
          description: data.descriptions.styles[style] ?? '',
          example: example(data.placeholders[query]![style.toLowerCase()]!),
        }),
      );
  }
  return matching([...PLACEHOLDER_NAMES], query, (name) => name).map((name) =>
    placeholder(name, { description: data.descriptions.placeholders[name] ?? '', takesStyles: stylesOf(name, data).length > 0 }),
  );
}

/** What's being written at the cursor: a placeholder, or a channel or role by name, or null for none of them. */
function typingAt(before: string, data: MessageData, example: (filled: string) => string): Typing | null {
  const typed = TYPING.exec(before);
  if (typed) return { start: typed.index, rest: PLACEHOLDER_REST, kind: 'placeholders', suggestions: placeholderSuggestions(typed, data, example) };
  const mention = MENTION.exec(before);
  if (!mention) return null;
  const [, prefix, query] = mention;
  if (prefix === '#') {
    // Ones the bot can't see are left out, like in the pickers
    const channels = matching(
      data.server.channels.filter((channel) => channel.canView),
      query!,
      (channel) => channel.name,
    );
    const suggestions = channels.map((channel) => ({
      key: channel.id,
      value: `#${channel.name}`,
      label: (
        <span className='flex min-w-0 items-center gap-2'>
          <Hash className='size-4 shrink-0 text-muted-foreground' />
          <span className='truncate'>{channel.name}</span>
        </span>
      ),
    }));
    return { start: mention.index, rest: MENTION_REST, kind: 'channels', suggestions };
  }
  const roles = matching(data.server.roles, query!, (role) => role.name);
  const suggestions = roles.map((role) => ({ key: role.id, value: `@${role.name}`, label: <RoleName role={role} /> }));
  return { start: mention.index, rest: MENTION_REST, kind: 'roles', suggestions };
}

const MARK = 'rounded-sm bg-discord-mention text-discord-mention-text';

interface Mark {
  start: number;
  end: number;
  className: string;
}

/** Where the text's placeholders and mentions are, placeholders that don't exist in red. Found in the whole text, so code around them counts. */
function marksOf(text: string, data: MessageData): Mark[] {
  const marks: Mark[] = [];
  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    // \{ is only a brace
    if (match[1] === undefined) continue;
    const className = isKnownPlaceholder(match, data) ? MARK : 'rounded-sm bg-destructive/20 text-destructive underline decoration-wavy';
    marks.push({ start: match.index, end: match.index + match[0].length, className });
  }
  // Like the preview, which shows them as mentions right away
  for (const [start, end] of mentionRanges(text, data.server)) marks.push({ start, end, className: MARK });
  return marks.toSorted((a, b) => a.start - b.start);
}

/** A piece of the text, from one place to another, with its marks. */
function highlighted(text: string, marks: Mark[], from: number, to: number) {
  const parts: React.ReactNode[] = [];
  let end = from;
  for (const mark of marks) {
    const start = Math.max(mark.start, from);
    const stop = Math.min(mark.end, to);
    if (start >= stop) continue;
    parts.push(
      text.slice(end, start),
      <span key={start} className={mark.className}>
        {text.slice(start, stop)}
      </span>,
    );
    end = stop;
  }
  return [...parts, text.slice(end, to)];
}

/** A text as it's typed. The field is see-through, over the same text with its placeholders marked. */
export function TextField({ ref, text, data, autoFocus = false, onChange }: TextFieldProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const t = useTranslations('editor.text');
  const tMention = useTranslations('editor.mention');
  const locale = useLocale();
  const timeZone = useTimeZone();
  const listId = useId();
  const [caret, setCaret] = useState(text.length);
  const [active, setActive] = useState(0);
  /** Where a placeholder starts whose suggestions were closed with Escape. */
  const [dismissed, setDismissed] = useState<number | null>(null);

  const example = (filled: string) => {
    const timestamp = TIMESTAMP.exec(filled);
    return timestamp ? formatTimestamp(Number(timestamp[1]), timestamp[2]!, { locale, timeZone }, data.now) : filled;
  };
  const typing = typingAt(text.slice(0, caret), data, example);
  const suggestions = typing && typing.start !== dismissed ? typing.suggestions : [];
  const takesStyles = suggestions[active]?.takesStyles ?? false;
  const isOpen = suggestions.length > 0;
  const start = typing?.start ?? caret;
  const marks = marksOf(text, data);

  function replace(from: number, to: number, value: string, selectFrom: number, selectTo = selectFrom) {
    // Shown right away, as the cursor can only be put into text that's there
    flushSync(() => {
      onChange(text.slice(0, from) + value + text.slice(to));
      setCaret(selectTo);
      setActive(0);
    });
    field.current?.focus();
    field.current?.setSelectionRange(selectFrom, selectTo);
  }

  function accept(value: string) {
    // The rest of what the cursor is in is replaced with it
    const rest = typing?.rest.exec(text.slice(caret))?.[0].length ?? 0;
    replace(start, caret + rest, value, start + value.length);
  }

  useImperativeHandle(ref, () => ({
    focus: () => field.current?.focus(),
    wrap: (mark) => {
      const { selectionStart: from = caret, selectionEnd: to = caret } = field.current ?? {};
      replace(from, to, mark + text.slice(from, to) + mark, from + mark.length, to + mark.length);
    },
    insert: (value) => {
      const { selectionStart: from = caret, selectionEnd: to = caret } = field.current ?? {};
      setDismissed(null);
      replace(from, to, value, from + value.length);
    },
  }));

  function onKeyDown(event: KeyboardEvent) {
    if (!isOpen) return;
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    if (event.key in steps) setActive((active + steps[event.key] + suggestions.length) % suggestions.length);
    else if (event.key === 'Enter' || event.key === 'Tab') accept(suggestions[active].value);
    else if (event.key === 'Escape') setDismissed(start);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className='grid *:col-start-1 *:row-start-1 *:min-w-0 *:wrap-break-word *:whitespace-pre-wrap'>
      <div aria-hidden>
        {highlighted(text, marks, 0, start)}
        <Popover open={isOpen}>
          <PopoverAnchor asChild>
            <span />
          </PopoverAnchor>
          <PopoverContent
            align='start'
            sideOffset={24}
            className='max-h-64 w-72 gap-0 p-0'
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            {/* Only the list scrolls, so the hint under it covers none of it */}
            <div
              id={listId}
              role='listbox'
              aria-label={typing?.kind === 'placeholders' ? t('placeholders') : tMention(typing?.kind ?? 'channels')}
              className='flex min-h-0 flex-col overflow-y-auto p-1'
            >
              {suggestions.map((entry, index) => (
                <button
                  key={entry.key}
                  type='button'
                  id={`${listId}-${index}`}
                  role='option'
                  aria-selected={index === active}
                  tabIndex={-1}
                  ref={index === active ? (element) => element?.scrollIntoView({ block: 'nearest' }) : undefined}
                  className='rounded-md px-2 py-1.5 text-left hover:bg-muted aria-selected:bg-muted'
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => accept(entry.value)}
                >
                  {entry.label}
                  {entry.description && (
                    <span className='block text-xs text-muted-foreground'>
                      {entry.description}
                      {entry.example && <span className='text-foreground'> · {entry.example}</span>}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {takesStyles && (
              <p className='border-t px-3 py-2 text-xs text-muted-foreground'>
                {t.rich('styles', { code: (chunks) => <code className='font-mono'>{chunks}</code> })}
              </p>
            )}
          </PopoverContent>
        </Popover>
        {highlighted(text, marks, start, text.length)}
        {/* Keeps the height of a last line that's still empty */}
        {'​'}
      </div>
      <textarea
        ref={field}
        autoFocus={autoFocus}
        rows={1}
        value={text}
        aria-label={t('field')}
        aria-autocomplete='list'
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen ? `${listId}-${active}` : undefined}
        className='resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none'
        onFocus={(event) => {
          if (event.target.selectionEnd === 0) event.target.setSelectionRange(text.length, text.length);
        }}
        onChange={(event) => {
          setCaret(event.target.selectionEnd);
          setActive(0);
          onChange(event.target.value);
        }}
        onSelect={(event) => setCaret(event.currentTarget.selectionEnd)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
