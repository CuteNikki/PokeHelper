'use client';

import { cn } from 'cn';
import { AtSign, Bold, Braces, CalendarClock, Italic, Smile } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';

import { EmojiPicker } from '@/components/editor/emoji-picker';
import { FormatMenu } from '@/components/editor/format-menu';
import { IconButton } from '@/components/editor/icon-button';
import { MentionPicker } from '@/components/editor/mention-picker';
import { type TextActions, TextField } from '@/components/editor/text-field';
import { TimePicker } from '@/components/editor/time-picker';
import { wrap } from '@/lib/markdown-edit';
import { hasPlaceholders, type MessageData } from '@/lib/placeholders';

interface TextEditorProps {
  text: string;
  data: MessageData;
  /** How long it is, with other texts it shares its room with. */
  length: number;
  max: number;
  /** What the length counts, for screen readers. */
  lengthLabel: string;
  /** What it says while it's empty. */
  placeholder?: string;
  autoFocus?: boolean;
  onChange: (text: string) => void;
}

/** A text of a Discord message, with a toolbar to format it and to put in what's hard to type. */
export function TextEditor({ text, data, length, max, lengthLabel, placeholder, autoFocus, onChange }: TextEditorProps) {
  const t = useTranslations('editor.text');
  const locale = useLocale();
  const actions = useRef<TextActions>(null);
  // The text keeps the cursor and what's selected in it while its buttons are used
  const keepFocus = (event: React.MouseEvent) => event.preventDefault();

  return (
    <div className='flex flex-col gap-1.5'>
      <div role='toolbar' aria-label={t('toolbar')} className='flex max-sm:-mx-1 sm:gap-0.5'>
        <IconButton icon={Bold} label={t('bold')} onMouseDown={keepFocus} onClick={() => actions.current?.edit((...at) => wrap(...at, '**'))} />
        <IconButton icon={Italic} label={t('italic')} onMouseDown={keepFocus} onClick={() => actions.current?.edit((...at) => wrap(...at, '*'))} />
        <FormatMenu onFormat={(change) => actions.current?.edit(change)} />
        {hasPlaceholders(data) && <IconButton icon={Braces} label={t('placeholder')} onMouseDown={keepFocus} onClick={() => actions.current?.insert('{')} />}
        {/* The server's emoji are written by name, like mentions, and turned into the emoji when it's saved */}
        <EmojiPicker
          emojis={data.server.emojis}
          botEmojis={data.server.botEmojis}
          keepFocus
          onPick={(emoji) => actions.current?.insert(typeof emoji === 'string' ? emoji : `:${emoji.name}:`)}
        >
          <IconButton icon={Smile} label={t('emoji')} onMouseDown={keepFocus} />
        </EmojiPicker>
        {/* Written by name too, as Discord shows the mentions' IDs nowhere */}
        <MentionPicker server={data.server} onPick={(mention) => actions.current?.insert(mention)}>
          <IconButton icon={AtSign} label={t('mention')} onMouseDown={keepFocus} />
        </MentionPicker>
        <TimePicker onPick={(timestamp) => actions.current?.insert(timestamp)}>
          <IconButton icon={CalendarClock} label={t('time')} onMouseDown={keepFocus} />
        </TimePicker>
      </div>
      <div className='relative rounded-lg border border-input px-2.5 pt-2 pb-6 text-base transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:text-sm dark:bg-input/30'>
        <TextField ref={actions} text={text} data={data} placeholder={placeholder} autoFocus={autoFocus} onChange={onChange} />
        <span className={cn('absolute right-2.5 bottom-1.5 text-xs text-muted-foreground tabular-nums', length > max && 'text-destructive')}>
          {length.toLocaleString(locale)}/{max.toLocaleString(locale)}
          <span className='sr-only'> {lengthLabel}</span>
        </span>
      </div>
    </div>
  );
}
