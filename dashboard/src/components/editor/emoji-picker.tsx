'use client';

import { EmojiPicker as Picker, type Locale } from 'frimousse';
import { SmilePlus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { InputGroupButton } from '@/components/ui/input-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { twemojiUrl } from '@/lib/discord/markdown';
import type { MessageData } from '@/lib/placeholders';

type ServerEmoji = MessageData['server']['emojis'][number];

/** As many emoji in a row as fit the popup on the narrowest phones. */
const COLUMNS = 8;
/**
 * The newest emoji version Twemoji has pictures for, which is what Discord shows them as. The picker would otherwise offer what the
 * device's own font can show, some of which would have no picture.
 */
const EMOJI_VERSION = 15;
/** Where the site serves Emojibase's list of emoji from, rather than a CDN. */
const EMOJI_DATA = '/emoji-data';

const CUSTOM_EMOJI = /^<(a?):(\w+):(\d+)>$/;

/** A server emoji written as Discord takes it in a button. */
const written = ({ id, name, animated }: ServerEmoji) => `<${animated ? 'a' : ''}:${name}:${id}>`;

/** The picture of an emoji as it's stored: a server's one written in full, or a standard one. */
export function emojiPicture(emoji: string) {
  const custom = CUSTOM_EMOJI.exec(emoji);
  return custom ? `https://cdn.discordapp.com/emojis/${custom[3]}.${custom[1] ? 'gif' : 'png'}` : twemojiUrl(emoji);
}

/* eslint-disable @next/next/no-img-element -- Emoji pictures are tiny and come in the size they're shown in */

const CELL = 'flex size-8 items-center justify-center rounded-md hover:bg-accent data-active:bg-accent';

/** A button for the emoji of a button: the server's emoji and the standard ones, drawn like Discord draws them. */
export function EmojiPicker({ value, emojis, onChange }: { value: string | null; emojis: ServerEmoji[]; onChange: (emoji: string | null) => void }) {
  const t = useTranslations('editor.emoji');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const pick = (emoji: string | null) => {
    onChange(emoji);
    setOpen(false);
    setSearch('');
  };
  const found = emojis.filter((emoji) => emoji.name.toLowerCase().includes(search.trim().toLowerCase()));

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
      <PopoverTrigger asChild>
        <InputGroupButton size='icon-xs' aria-label={value ? t('change') : t('pick')} title={value ? t('change') : t('pick')}>
          {value ? <img src={emojiPicture(value)} alt='' className='size-5' /> : <SmilePlus />}
        </InputGroupButton>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-auto gap-2 p-2'>
        <Picker.Root
          locale={locale}
          columns={COLUMNS}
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
          {emojis.length > 0 ? (
            <Tabs defaultValue='server'>
              <TabsList className='w-full'>
                <TabsTrigger value='server'>{t('server')}</TabsTrigger>
                <TabsTrigger value='standard'>{t('standard')}</TabsTrigger>
              </TabsList>
              <TabsContent value='server'>
                {found.length > 0 ? (
                  <div className='grid h-72 [scrollbar-gutter:stable] auto-rows-min grid-cols-8 overflow-y-auto px-0.5'>
                    {found.map((emoji) => (
                      <button key={emoji.id} type='button' className={CELL} title={`:${emoji.name}:`} onClick={() => pick(written(emoji))}>
                        <img src={emojiPicture(written(emoji))} alt={`:${emoji.name}:`} className='size-6 object-contain' loading='lazy' />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className='flex h-72 items-center justify-center text-muted-foreground'>{t('none')}</p>
                )}
              </TabsContent>
              <TabsContent value='standard'>{standard}</TabsContent>
            </Tabs>
          ) : (
            standard
          )}
        </Picker.Root>
        {value && (
          <Button variant='ghost' size='sm' onClick={() => pick(null)}>
            {t('remove')}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
