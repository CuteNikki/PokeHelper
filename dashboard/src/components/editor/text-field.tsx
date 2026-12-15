'use client';

import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';
import { type KeyboardEvent, type Ref, useId, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { useTimeZone } from '@/components/local-time';
import { formatTimestamp } from '@/lib/discord/markdown';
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

interface Suggestion {
  /** What's put between the braces. */
  value: string;
  description: string;
  /** How it looks, for a style. */
  example?: string;
}

/** The styles a placeholder takes besides the plain one, by what the bot filled it with in each, in lower case. */
const stylesOf = (name: string, data: MessageData) => Object.keys(data.placeholders[name] ?? {}).filter((style) => style !== '');

function suggestionsFor([, query, styleQuery]: RegExpExecArray, data: MessageData, example: (filled: string) => string): Suggestion[] {
  if (styleQuery !== undefined) {
    // The style names as the reference writes them, like dateLong, in its order
    const styles = Object.keys(data.descriptions.styles).filter((style) => stylesOf(query, data).includes(style.toLowerCase()));
    return styles
      .filter((style) => style.toLowerCase().startsWith(styleQuery.toLowerCase()))
      .map((style) => ({
        value: `${query}:${style}`,
        description: data.descriptions.styles[style] ?? '',
        example: example(data.placeholders[query]![style.toLowerCase()]!),
      }));
  }
  const search = query.toLowerCase();
  const matches = PLACEHOLDER_NAMES.filter((name) => name.toLowerCase().includes(search)).map((name) => ({
    value: name,
    description: data.descriptions.placeholders[name] ?? '',
  }));
  const startsWith = ({ value }: Suggestion) => value.toLowerCase().startsWith(search);
  return matches.toSorted((a, b) => Number(startsWith(b)) - Number(startsWith(a)));
}

/** The text with its placeholders marked, the ones that don't exist in red. */
function highlighted(text: string, data: MessageData) {
  const parts: React.ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    // \{ is only a brace
    if (match[1] === undefined) continue;
    const isKnown = isKnownPlaceholder(match, data);
    parts.push(
      text.slice(end, match.index),
      <span
        key={match.index}
        className={cn('rounded-sm', isKnown ? 'bg-discord-mention text-discord-mention-text' : 'bg-destructive/20 text-destructive underline decoration-wavy')}
      >
        {match[0]}
      </span>,
    );
    end = match.index + match[0].length;
  }
  return [...parts, text.slice(end)];
}

/** A text as it's typed. The field is see-through, over the same text with its placeholders marked. */
export function TextField({ ref, text, data, autoFocus = false, onChange }: TextFieldProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const t = useTranslations('editor.text');
  const locale = useLocale();
  const timeZone = useTimeZone();
  const listId = useId();
  const [caret, setCaret] = useState(text.length);
  const [active, setActive] = useState(0);
  /** Where a placeholder starts whose suggestions were closed with Escape. */
  const [dismissed, setDismissed] = useState<number | null>(null);

  const typing = TYPING.exec(text.slice(0, caret));
  const example = (filled: string) => {
    const timestamp = TIMESTAMP.exec(filled);
    return timestamp ? formatTimestamp(Number(timestamp[1]), timestamp[2]!, { locale, timeZone }, data.now) : filled;
  };
  const suggestions = typing && typing.index !== dismissed ? suggestionsFor(typing, data, example) : [];
  // Whether the one that's picked takes styles, which are offered once a colon is typed after it
  const takesStyles = typing?.[2] === undefined && suggestions.length > 0 && stylesOf(suggestions[active]?.value ?? '', data).length > 0;
  const isOpen = suggestions.length > 0;
  const start = typing?.index ?? caret;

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

  function accept(name: string) {
    // The rest of a placeholder the cursor is in is replaced with it
    const rest = /^[\w.]*(?::\w*)?\}?/.exec(text.slice(caret))?.[0].length ?? 0;
    const value = `{${name}}`;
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
        {highlighted(text.slice(0, start), data)}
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
            <div id={listId} role='listbox' aria-label={t('placeholders')} className='flex min-h-0 flex-col overflow-y-auto p-1'>
              {suggestions.map((entry, index) => (
                <button
                  key={entry.value}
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
                  <span className='block font-mono text-xs'>{`{${entry.value}}`}</span>
                  <span className='block text-xs text-muted-foreground'>
                    {entry.description}
                    {entry.example && <span className='text-foreground'> · {entry.example}</span>}
                  </span>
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
        {highlighted(text.slice(start), data)}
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
