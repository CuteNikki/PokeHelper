'use client';

import { Smile } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { flushSync } from 'react-dom';

import { EmojiPicker } from '@/components/editor/emoji-picker';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import type { MessageData } from '@/lib/placeholders';

interface TitleFieldProps {
  id: string;
  value: string;
  max: number;
  placeholder: string;
  emojis: MessageData['server']['emojis'];
  onChange: (value: string) => void;
}

/** A line of text that can have emoji in it. */
export function TitleField({ id, value, max, placeholder, emojis, onChange }: TitleFieldProps) {
  const t = useTranslations('editor.text');
  const field = useRef<HTMLInputElement>(null);

  function insert(emoji: string) {
    const { selectionStart, selectionEnd } = field.current ?? {};
    const from = selectionStart ?? value.length;
    const changed = value.slice(0, from) + emoji + value.slice(selectionEnd ?? from);
    if (changed.length > max) return;
    // Right away, as the cursor can only go after an emoji that's there
    flushSync(() => onChange(changed));
    field.current?.focus();
    field.current?.setSelectionRange(from + emoji.length, from + emoji.length);
  }

  return (
    <InputGroup>
      <InputGroupInput
        ref={field}
        id={id}
        value={value}
        maxLength={max}
        placeholder={placeholder}
        autoComplete='off'
        onChange={(event) => onChange(event.target.value)}
      />
      <InputGroupAddon align='inline-end'>
        {/* The server's are written by name, like in longer texts */}
        <EmojiPicker emojis={emojis} keepFocus onPick={(emoji) => insert(typeof emoji === 'string' ? emoji : `:${emoji.name}:`)}>
          <InputGroupButton size='icon-xs' aria-label={t('emoji')} title={t('emoji')}>
            <Smile />
          </InputGroupButton>
        </EmojiPicker>
      </InputGroupAddon>
    </InputGroup>
  );
}
