'use client';

import type { TicketPanelAnswer, TicketTypeSummary } from 'bot/api';
import { cn } from 'cn';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { useTimeZone } from '@/components/local-time';
import { emojiImage, markdown } from '@/lib/discord/markdown';
import { namesOf } from '@/lib/discord/names';
import { usableEmoji } from '@/lib/locked-emojis';
import type { MessageData } from '@/lib/placeholders';

/** As many buttons as Discord puts in a row. */
const ROW = 5;

interface TypesProps {
  types: TicketTypeSummary[];
  /** An emoji's picture, made by the bot's own markdown code, which escapes what it's given. */
  emojiOf: (emoji: string) => React.ReactNode;
  isOn: boolean;
}

function TypeButtons({ types, emojiOf, isOn }: TypesProps) {
  const rows = Array.from({ length: Math.ceil(types.length / ROW) }, (_, index) => types.slice(index * ROW, (index + 1) * ROW));
  return rows.map((row) => (
    <div key={row[0].id} className='action-row'>
      {row.map(({ id, name, emoji }) => (
        <span key={id} className={cn('button secondary', !isOn && 'disabled')}>
          {emoji && emojiOf(emoji)}
          <span className='label'>{name}</span>
        </span>
      ))}
    </div>
  ));
}

/** The dropdown, which opens with a click, as its descriptions are only seen in it. */
function TypeSelect({ types, emojiOf, isOn, placeholder }: TypesProps & { placeholder: string }) {
  const [isOpen, setIsOpen] = useState(false);
  // Without an emoji of its own a type lines up with the others' names, when they have one
  const isIndented = types.some(({ emoji }) => emoji);
  const Chevron = isOpen ? ChevronUp : ChevronDown;
  return (
    <div className='select-holder'>
      <button
        data-site-ui
        type='button'
        aria-expanded={isOpen}
        disabled={!isOn}
        className={cn('select text-left', isOn ? 'cursor-pointer' : 'disabled')}
        onClick={(event) => {
          // It opens here, so its part of the list isn't scrolled to
          event.stopPropagation();
          setIsOpen(!isOpen);
        }}
      >
        <span className='placeholder'>{placeholder}</span>
        <Chevron className='chevron' />
      </button>
      {/* Under it instead of over the message, where Discord opens it, so the text above stays in sight */}
      {isOpen && isOn && (
        <div className='select-list static! mt-2 max-h-none!'>
          {types.map(({ id, name, emoji, description }) => (
            <div key={id} className='select-option'>
              {emoji && emojiOf(emoji)}
              <div className={cn('select-option-text', isIndented && !emoji && 'indented')}>
                <div className='select-option-label'>{name}</div>
                {description && <div className='select-option-description'>{description}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface PanelTypesProps {
  data: MessageData;
  /** In the order they're shown in. */
  types: TicketTypeSummary[];
  useSelect: boolean;
  /** What it says while it's off, and in the dropdown before a type is picked. */
  words: TicketPanelAnswer['words'];
  /** Whether tickets can be opened from it, which a posted panel says when they can't. */
  isOn: boolean;
}

/** What tickets are opened with, as Discord shows it on a panel. */
export function PanelTypes({ data, types: saved, useSelect, words, isOn }: PanelTypesProps) {
  const t = useTranslations('ticketsPage.preview');
  const names = namesOf(data, useLocale(), useTimeZone());
  // A locked emoji is left out, like the bot does
  const types = saved.map((type) => ({ ...type, emoji: usableEmoji(type.emoji, data.server) }));
  const emojiOf = (emoji: string) => <span className='contents' dangerouslySetInnerHTML={{ __html: emojiImage(emoji, names) }} />;
  return (
    <div className='grid grid-cols-1 gap-2'>
      {!isOn && <div className='markup text-display' dangerouslySetInnerHTML={{ __html: markdown(`-# ${words.disabled}`, names) }} />}
      {types.length === 0 && <p className='markup text-(--text-muted)'>{t('none')}</p>}
      {types.length > 0 &&
        (useSelect ? (
          <TypeSelect types={types} emojiOf={emojiOf} isOn={isOn} placeholder={words.placeholder} />
        ) : (
          <TypeButtons types={types} emojiOf={emojiOf} isOn={isOn} />
        ))}
    </div>
  );
}
