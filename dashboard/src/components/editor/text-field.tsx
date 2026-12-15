'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, type Ref, useId, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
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

/** A placeholder that's being typed, up to the cursor. */
const TYPING = /\{([\w.]*)$/;

function suggestionsFor(query: string, descriptions: MessageData['descriptions']) {
  const search = query.toLowerCase();
  const matches = PLACEHOLDER_NAMES.filter((name) => name.toLowerCase().includes(search)).map((name) => ({ name, description: descriptions[name] ?? '' }));
  const startsWith = (name: string) => name.toLowerCase().startsWith(search);
  return matches.toSorted((a, b) => Number(startsWith(b.name)) - Number(startsWith(a.name)));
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
  const listId = useId();
  const [caret, setCaret] = useState(text.length);
  const [active, setActive] = useState(0);
  /** Where a placeholder starts whose suggestions were closed with Escape. */
  const [dismissed, setDismissed] = useState<number | null>(null);

  const typing = TYPING.exec(text.slice(0, caret));
  const suggestions = typing && typing.index !== dismissed ? suggestionsFor(typing[1], data.descriptions) : [];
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
    const rest = /^[\w.]*\}?/.exec(text.slice(caret))?.[0].length ?? 0;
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
    else if (event.key === 'Enter' || event.key === 'Tab') accept(suggestions[active].name);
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
            className='max-h-64 w-72 gap-0 overflow-y-auto p-1'
            id={listId}
            role='listbox'
            aria-label={t('placeholders')}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            {suggestions.map((entry, index) => (
              <button
                key={entry.name}
                type='button'
                id={`${listId}-${index}`}
                role='option'
                aria-selected={index === active}
                tabIndex={-1}
                ref={index === active ? (element) => element?.scrollIntoView({ block: 'nearest' }) : undefined}
                className='rounded-md px-2 py-1.5 text-left hover:bg-muted aria-selected:bg-muted'
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => accept(entry.name)}
              >
                <span className='block font-mono text-xs'>{`{${entry.name}}`}</span>
                <span className='block text-xs text-muted-foreground'>{entry.description}</span>
              </button>
            ))}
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
