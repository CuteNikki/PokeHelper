'use client';

import { Hash } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type KeyboardEvent, type ReactNode, type Ref, useEffect, useEffectEvent, useId, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { RoleName } from '@/components/editor/role-name';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { useTimeZone } from '@/components/local-time';
import { emojiPicture } from '@/components/editor/emoji-picker';
import { formatTimestamp, twemojiUrl } from '@/lib/discord/markdown';
import { type StandardEmoji, useStandardEmojis } from '@/lib/emoji-data';
import { continueList, type Edit, indentLines, wrap } from '@/lib/markdown-edit';
import { mentionRanges } from '@/lib/mentions';
import { type Snapshot, TextHistory } from '@/lib/text-history';
import { hasPlaceholders, isKnownPlaceholder, type MessageData, PLACEHOLDER_PATTERN, placeholderNames, PLAIN } from '@/lib/placeholders';

/** A change from markdown-edit, made where the cursor is, or nothing for one that doesn't apply there. */
export type TextChange = (text: string, from: number, to: number) => Edit | null;

/** Keys that put marks around what's selected, like in Discord. */
const MARK_KEYS: Record<string, string> = { b: '**', i: '*', u: '__' };

/** What the toolbar does to the text that's being written. */
export interface TextActions {
  focus: () => void;
  /** Change the text around what's selected, like with marks or a line format. */
  edit: (change: TextChange) => void;
  insert: (text: string) => void;
}

interface TextFieldProps {
  ref: Ref<TextActions>;
  text: string;
  data: MessageData;
  /** What it says while it's empty. */
  placeholder?: string;
  /** Whether it takes the focus when it's shown, like when it was just added. */
  autoFocus?: boolean;
  onChange: (text: string) => void;
}

/** A placeholder that's being typed, up to the cursor, with the style after its colon once that's typed. */
const TYPING = /\{([\w.]*)(?::(\w*))?$/;
/** A placeholder filled in as one of Discord's timestamps, which the suggestions show like Discord would. */
const TIMESTAMP = /^<t:(-?\d+):(\w)>$/;
/** Timestamps written in a text, like the date and time button puts in. */
const TIMESTAMP_PATTERN = /<t:-?\d+(?::[tTdDfFsSR])?>/g;

/**
 * A channel or role being written by name, up to the cursor. Not in the middle of a word, like in an email, or right after another #,
 * like in a heading.
 */
const MENTION = /(?<![\p{L}\p{N}_#@])([#@])([^\s#@]*)$/u;
/** The rest of what's being written after the cursor, which a suggestion replaces too. */
const PLACEHOLDER_REST = /^[\w.]*(?::\w*)?\}?/;
const MENTION_REST = /^[^\s#@]*/;
/** An emoji being written by name, from two letters on like in Discord. Not after a letter or number, like in a time, or in `<:name:id>`. */
const EMOJI_TYPING = /(?<![\p{L}\p{N}_:<]):([\w~]{2,})$/u;
const EMOJI_REST = /^[\w~]*:?/;
/** As many emoji as are worth scrolling through, of the hundreds a short name can match. */
const MAX_EMOJI_SUGGESTIONS = 30;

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
  kind: 'placeholders' | 'channels' | 'roles' | 'emoji';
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
const stylesOf = (name: string, data: MessageData) => Object.keys(data.placeholders[name] ?? {}).filter((style) => style !== '' && !style.startsWith(PLAIN));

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
  return matching(placeholderNames(data), query, (name) => name).map((name) =>
    placeholder(name, { description: data.descriptions.placeholders[name] ?? '', takesStyles: stylesOf(name, data).length > 0 }),
  );
}

/** What's being written at the cursor: a placeholder, or a channel or role by name, or null for none of them. */
/** The server's emoji, the bot's and the standard ones whose names have what's typed, the server's first, as they're its own. */
function emojiSuggestions(query: string, data: MessageData, standard: StandardEmoji[]): Suggestion[] {
  const search = query.toLowerCase();
  const server = matching([...data.server.emojis.filter((emoji) => !emoji.isLocked), ...data.server.botEmojis], query, (emoji) => emoji.name).map((emoji) => {
    const written = `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
    // Written by name, like mentions, and turned into the emoji when it's saved
    return { key: emoji.id, value: `:${emoji.name}:`, label: <EmojiLabel picture={emojiPicture(written)} name={`:${emoji.name}:`} /> };
  });
  // Like Discord, by the short name first, then by the name in the page's language, then by what it's about
  const rank = (emoji: StandardEmoji) => {
    if (emoji.shortcodes.includes(search)) return 0;
    if (emoji.shortcodes.some((code) => code.startsWith(search))) return 1;
    const label = emoji.label.toLowerCase();
    if (label.startsWith(search)) return 2;
    if (label.includes(search) || emoji.shortcodes.some((code) => code.includes(search))) return 3;
    return emoji.tags.some((tag) => tag.toLowerCase().startsWith(search)) ? 4 : null;
  };
  const ranked = standard.flatMap((emoji) => {
    const place = rank(emoji);
    return place === null ? [] : [{ emoji, place }];
  });
  const standardOnes = ranked
    .toSorted((a, b) => a.place - b.place)
    .map(({ emoji }) => ({
      key: emoji.emoji,
      value: emoji.emoji,
      label: <EmojiLabel picture={twemojiUrl(emoji.emoji)} name={emoji.shortcodes[0] ? `:${emoji.shortcodes[0]}:` : emoji.label} detail={emoji.label} />,
    }));
  return [...server, ...standardOnes].slice(0, MAX_EMOJI_SUGGESTIONS);
}

function EmojiLabel({ picture, name, detail }: { picture: string; name: string; detail?: string }) {
  return (
    <span className='flex min-w-0 items-center gap-2'>
      {/* eslint-disable-next-line @next/next/no-img-element -- Emoji pictures are tiny and come in the size they're shown in */}
      <img src={picture} alt='' className='size-5 shrink-0 object-contain' />
      <span className='min-w-0 truncate'>{name}</span>
      {/* Gives way first, so the name stays whole where it can */}
      {detail && detail !== name && <span className='min-w-0 shrink-1000 truncate text-xs text-muted-foreground'>{detail}</span>}
    </span>
  );
}

function typingAt(before: string, data: MessageData, example: (filled: string) => string, standard: StandardEmoji[] | null): Typing | null {
  const typed = hasPlaceholders(data) && TYPING.exec(before);
  if (typed) return { start: typed.index, rest: PLACEHOLDER_REST, kind: 'placeholders', suggestions: placeholderSuggestions(typed, data, example) };
  const emoji = EMOJI_TYPING.exec(before);
  if (emoji) return { start: emoji.index, rest: EMOJI_REST, kind: 'emoji', suggestions: emojiSuggestions(emoji[1]!, data, standard ?? []) };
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
  // Where there are none, braces are only braces
  for (const match of hasPlaceholders(data) ? text.matchAll(PLACEHOLDER_PATTERN) : []) {
    // \{ is only a brace
    if (match[1] === undefined) continue;
    const className = isKnownPlaceholder(match, data) ? MARK : 'rounded-sm bg-destructive/20 text-destructive underline decoration-wavy';
    marks.push({ start: match.index, end: match.index + match[0].length, className });
  }
  // Like the preview, which shows them as mentions right away
  for (const [start, end] of mentionRanges(text, data.server)) marks.push({ start, end, className: MARK });
  // Discord shows these on a gray background, in each reader's own time
  for (const match of text.matchAll(TIMESTAMP_PATTERN))
    marks.push({ start: match.index, end: match.index + match[0].length, className: 'rounded-sm bg-foreground/15' });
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
export function TextField({ ref, text, data, placeholder, autoFocus = false, onChange }: TextFieldProps) {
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
  const [history] = useState(() => new TextHistory());
  /** What was selected before the last change, which typing doesn't tell anymore once it's made. */
  const selection = useRef({ from: text.length, to: text.length });
  /** The text as the field last made it, to tell when it was changed somewhere else, like by Discard. */
  const own = useRef(text);

  useEffect(() => {
    if (text === own.current) return;
    history.clear();
    own.current = text;
  }, [text, history]);

  const current = (): Snapshot => ({ text, ...selection.current });

  /** Shows a text with what's selected in it right away, as the cursor can only be put into text that's there. */
  function show({ text: shown, from, to }: Snapshot) {
    own.current = shown;
    flushSync(() => {
      onChange(shown);
      setCaret(to);
      setActive(0);
    });
    field.current?.focus();
    field.current?.setSelectionRange(from, to);
    selection.current = { from, to };
  }

  function step(back: boolean) {
    const snapshot = back ? history.undo(current()) : history.redo(current());
    if (snapshot) show(snapshot);
  }

  const example = (filled: string) => {
    const timestamp = TIMESTAMP.exec(filled);
    return timestamp ? formatTimestamp(Number(timestamp[1]), timestamp[2]!, { locale, timeZone }, data.now) : filled;
  };
  const before = text.slice(0, caret);
  // Loaded once an emoji is first written by name; the server's are there before that
  const standard = useStandardEmojis(locale, EMOJI_TYPING.test(before));
  const typing = typingAt(before, data, example, standard);
  const suggestions = typing && typing.start !== dismissed ? typing.suggestions : [];
  // Moving the cursor to another name can leave fewer suggestions than the one picked
  const picked = Math.min(active, Math.max(0, suggestions.length - 1));
  const takesStyles = suggestions[picked]?.takesStyles ?? false;
  const isOpen = suggestions.length > 0;
  const start = typing?.start ?? caret;
  const marks = marksOf(text, data);

  function replace(from: number, to: number, value: string, selectFrom: number, selectTo = selectFrom) {
    history.record(current(), 'edit');
    show({ text: text.slice(0, from) + value + text.slice(to), from: selectFrom, to: selectTo });
  }

  function accept(value: string) {
    // The rest of what the cursor is in is replaced with it
    const rest = typing?.rest.exec(text.slice(caret))?.[0].length ?? 0;
    replace(start, caret + rest, value, start + value.length);
  }

  /** Makes a change where the cursor is, and tells whether there was one to make. */
  function edit(change: TextChange) {
    const { selectionStart: from = caret, selectionEnd: to = caret } = field.current ?? {};
    const result = change(text, from, to);
    if (result) replace(0, text.length, result.text, result.from, result.to);
    return result !== null;
  }

  useImperativeHandle(ref, () => ({
    focus: () => field.current?.focus(),
    edit,
    insert: (value) => {
      const { selectionStart: from = caret, selectionEnd: to = caret } = field.current ?? {};
      setDismissed(null);
      replace(from, to, value, from + value.length);
    },
  }));

  /** Lists that go on and move in and out, and marks by their keys, for keys that aren't for the suggestions. */
  function onEditingKey(event: KeyboardEvent) {
    // Keys that pick a character in an input method, like for Japanese, aren't meant for the text yet
    if (event.nativeEvent.isComposing) return false;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key in MARK_KEYS) return edit((...at) => wrap(...at, MARK_KEYS[key]!));
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) return edit(continueList);
    if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) return edit((...at) => indentLines(...at, event.shiftKey));
    return false;
  }

  /** Ctrl+Z and the like, which always use the field's own history, as the browser's would skip what the page changed. */
  function onHistoryKey(event: KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return false;
    const key = event.key.toLowerCase();
    if (key === 'z') step(!event.shiftKey);
    else if (key === 'y' && !event.shiftKey) step(false);
    else return false;
    return true;
  }

  // Undo and redo from the browser's own menus, like the one on right-click
  const onHistoryInput = useEffectEvent((event: InputEvent) => {
    if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return;
    event.preventDefault();
    step(event.inputType === 'historyUndo');
  });
  useEffect(() => {
    const element = field.current;
    element?.addEventListener('beforeinput', onHistoryInput);
    return () => element?.removeEventListener('beforeinput', onHistoryInput);
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    if (onHistoryKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!isOpen) {
      if (onEditingKey(event)) {
        event.preventDefault();
        // Ctrl+B is also the sidebar's, which listens on the whole page and would open or close it while making text bold
        event.stopPropagation();
      }
      return;
    }
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    if (event.key in steps) setActive((picked + steps[event.key] + suggestions.length) % suggestions.length);
    else if (event.key === 'Enter' || event.key === 'Tab') accept(suggestions[picked].value);
    else if (event.key === 'Escape') setDismissed(start);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className='grid *:col-start-1 *:row-start-1 *:min-w-0 *:wrap-break-word *:whitespace-pre-wrap'>
      <div aria-hidden>
        {/* Keeps the room of what's shown while it's empty */}
        {!text && <span className='invisible'>{placeholder}</span>}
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
              aria-label={typing?.kind === 'placeholders' ? t('placeholders') : typing?.kind === 'emoji' ? t('emoji') : tMention(typing?.kind ?? 'channels')}
              className='flex min-h-0 flex-col overflow-y-auto p-1'
            >
              {suggestions.map((entry, index) => (
                <button
                  key={entry.key}
                  type='button'
                  id={`${listId}-${index}`}
                  role='option'
                  aria-selected={index === picked}
                  tabIndex={-1}
                  ref={index === picked ? (element) => element?.scrollIntoView({ block: 'nearest' }) : undefined}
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
        placeholder={placeholder}
        aria-label={t('field')}
        aria-autocomplete='list'
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen ? `${listId}-${picked}` : undefined}
        className='resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none placeholder:text-muted-foreground'
        onFocus={(event) => {
          if (event.target.selectionEnd === 0) event.target.setSelectionRange(text.length, text.length);
        }}
        onChange={(event) => {
          const { data, inputType } = event.nativeEvent as InputEvent;
          // A space or a new line ends a word, which is undone on its own
          const endsWord = /\s/.test(data ?? '') || inputType === 'insertLineBreak';
          history.record(current(), 'typing', Date.now(), endsWord);
          own.current = event.target.value;
          selection.current = { from: event.target.selectionStart, to: event.target.selectionEnd };
          setCaret(event.target.selectionEnd);
          setActive(0);
          onChange(event.target.value);
        }}
        onSelect={(event) => {
          const { selectionStart, selectionEnd } = event.currentTarget;
          selection.current = { from: selectionStart, to: selectionEnd };
          setCaret(selectionEnd);
        }}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
