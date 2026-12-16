'use client';

import { EmojiPicker as Picker, type Locale } from 'frimousse';
import { SmilePlus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';
import { InputGroupButton } from '@/components/ui/input-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { twemojiUrl } from '@/lib/discord/markdown';
import { EMOJI_DATA, EMOJI_VERSION } from '@/lib/emoji-data';
import type { MessageData } from '@/lib/placeholders';

type ServerEmoji = MessageData['server']['emojis'][number];

/** As many emoji in a row as fit the popup on the narrowest phones. */
const COLUMNS = 8;

const CUSTOM_EMOJI = /^<(a?):(\w+):(\d+)>$/;

/** A server emoji written as Discord takes it in a button. */
export const written = ({ id, name, animated }: ServerEmoji) => `<${animated ? 'a' : ''}:${name}:${id}>`;

/** The picture of an emoji as it's stored: a server's one written in full, or a standard one. */
export function emojiPicture(emoji: string) {
  const custom = CUSTOM_EMOJI.exec(emoji);
  return custom ? `https://cdn.discordapp.com/emojis/${custom[3]}.${custom[1] ? 'gif' : 'png'}` : twemojiUrl(emoji);
}

/* eslint-disable @next/next/no-img-element -- Emoji pictures are tiny and come in the size they're shown in */

const CELL = 'flex size-8 items-center justify-center rounded-md hover:bg-accent data-active:bg-accent';

interface EmojiPickerProps {
  /** The button that opens it. */
  children: ReactNode;
  emojis: ServerEmoji[];
  /** The bot's own icons, for texts, which can have them. */
  botEmojis?: ServerEmoji[];
  /** A standard emoji as itself, or one of the server's. */
  onPick: (emoji: string | ServerEmoji) => void;
  /** Offers to take the emoji away, for one that has one. */
  onRemove?: () => void;
  /** Leaves the focus where onPick put it, like back in a text, rather than on the button that opened it. */
  keepFocus?: boolean;
}

/** A popup to pick from the server's emoji and the standard ones, drawn like Discord draws them. */
export function EmojiPicker({ children, emojis, botEmojis = [], onPick, onRemove, keepFocus = false }: EmojiPickerProps) {
  const t = useTranslations('editor.emoji');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const close = () => {
    setOpen(false);
    setSearch('');
  };
  const pick = (emoji: string | ServerEmoji) => {
    close();
    onPick(emoji);
  };
  const matching = (list: ServerEmoji[]) => list.filter((emoji) => emoji.name.toLowerCase().includes(search.trim().toLowerCase()));
  const grid = (list: ServerEmoji[]) =>
    list.length > 0 ? (
      <div className='grid h-72 [scrollbar-gutter:stable] auto-rows-min grid-cols-8 overflow-y-auto px-0.5'>
        {list.map((emoji) => (
          <button key={emoji.id} type='button' className={CELL} title={`:${emoji.name}:`} onClick={() => pick(emoji)}>
            <img src={emojiPicture(written(emoji))} alt={`:${emoji.name}:`} className='size-6 object-contain' loading='lazy' />
          </button>
        ))}
      </div>
    ) : (
      <p className='flex h-72 items-center justify-center text-muted-foreground'>{t('none')}</p>
    );

  const standard = (
    <Picker.Viewport className='h-72 outline-none'>
      <Picker.Loading className='flex h-full items-center justify-center text-muted-foreground'>{t('loading')}</Picker.Loading>
      <Picker.Empty className='flex h-full items-center justify-center text-muted-foreground'>{t('none')}</Picker.Empty>
      <Picker.List
        className='pb-1 select-none'
        components={{
          CategoryHeader: ({ category, ...props }) => (
            <div className='bg-popover px-1 pt-2 pb-1 text-xs font-medium text-muted-foreground' {...props}>
              {category.label}
            </div>
          ),
          Row: ({ children, ...props }) => (
            <div className='px-0.5' {...props}>
              {children}
            </div>
          ),
          Emoji: ({ emoji, ...props }) => (
            <button className={CELL} {...props}>
              <img src={twemojiUrl(emoji.emoji)} alt='' className='size-6' loading='lazy' />
            </button>
          ),
        }}
      />
    </Picker.Viewport>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align='start' className='w-auto gap-2 p-2' onCloseAutoFocus={keepFocus ? (event) => event.preventDefault() : undefined}>
        <Picker.Root
          locale={locale}
          columns={COLUMNS}
          // Rather than what the device's own font can show, some of which Twemoji has no picture for
          emojiVersion={EMOJI_VERSION}
          emojibaseUrl={EMOJI_DATA}
          onEmojiSelect={({ emoji }) => pick(emoji)}
          className='flex flex-col gap-2'
        >
          <Picker.Search
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className='h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'
          />
          {emojis.length + botEmojis.length > 0 ? (
            <Tabs defaultValue={emojis.length > 0 ? 'server' : 'bot'}>
              <TabsList className='w-full'>
                {emojis.length > 0 && <TabsTrigger value='server'>{t('server')}</TabsTrigger>}
                {botEmojis.length > 0 && <TabsTrigger value='bot'>{t('bot')}</TabsTrigger>}
                <TabsTrigger value='standard'>{t('standard')}</TabsTrigger>
              </TabsList>
              <TabsContent value='server'>{grid(matching(emojis))}</TabsContent>
              <TabsContent value='bot'>{grid(matching(botEmojis))}</TabsContent>
              <TabsContent value='standard'>{standard}</TabsContent>
            </Tabs>
          ) : (
            standard
          )}
        </Picker.Root>
        {onRemove && (
          <Button
            variant='ghost'
            size='sm'
            onClick={() => {
              close();
              onRemove();
            }}
          >
            {t('remove')}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** The emoji of a button, picked with a button in its label's field. */
export function ButtonEmoji({ value, emojis, onChange }: { value: string | null; emojis: ServerEmoji[]; onChange: (emoji: string | null) => void }) {
  const t = useTranslations('editor.emoji');
  return (
    <EmojiPicker
      emojis={emojis}
      onPick={(emoji) => onChange(typeof emoji === 'string' ? emoji : written(emoji))}
      onRemove={value ? () => onChange(null) : undefined}
    >
      <InputGroupButton size='icon-xs' aria-label={value ? t('change') : t('pick')} title={value ? t('change') : t('pick')}>
        {value ? <img src={emojiPicture(value)} alt='' className='size-5' /> : <SmilePlus />}
      </InputGroupButton>
    </EmojiPicker>
  );
}
