'use client';

import { Apple, Bike, Bot, Flag, Gamepad2, Heart, Lamp, Leaf, Lock, MousePointerClick, Search, Shapes, Smile, SmilePlus, type LucideIcon } from 'lucide-react';
import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';
import { type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from 'react';

import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFocusAfterPick } from '@/hooks/use-focus-after-pick';
import { twemojiUrl } from '@/lib/discord/markdown';
import { type StandardEmoji, useStandardEmojis } from '@/lib/emoji-data';
import { lockedEmoji } from '@/lib/locked-emojis';
import type { MessageData } from '@/lib/placeholders';

type Server = MessageData['server'];
type ServerEmoji = Server['emojis'][number];

/** As many emoji in a row as fit the popup on the narrowest phones, and as many as the arrow keys move up or down. */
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

/** A picked emoji's picture, greyed out with a lock while it's locked, which the bot leaves out of its posts until the server's boosts are back. */
export function PickedEmoji({ emoji, server }: { emoji: string; server: Pick<Server, 'emojis'> }) {
  const t = useTranslations('editor.emoji');
  const isLocked = lockedEmoji(emoji, server) !== null;
  return (
    <span className='relative flex' title={isLocked ? t('leftOut') : undefined}>
      <img src={emojiPicture(emoji)} alt='' className={cn('size-5 object-contain', isLocked && 'opacity-40 grayscale')} />
      {isLocked && (
        <>
          <Lock aria-hidden className='absolute inset-0 m-auto size-3 text-foreground' />
          <span className='sr-only'>{t('leftOut')}</span>
        </>
      )}
    </span>
  );
}

type StandardSection = 'people' | 'nature' | 'food' | 'activities' | 'travel' | 'objects' | 'symbols' | 'flags';

/** The standard emoji's sections in Discord's order, by Emojibase's groups. Smileys and people are one, like on Discord. */
const STANDARD_SECTIONS: { key: StandardSection; groups: number[]; icon: LucideIcon }[] = [
  { key: 'people', groups: [0, 1], icon: Smile },
  { key: 'nature', groups: [3], icon: Leaf },
  { key: 'food', groups: [4], icon: Apple },
  { key: 'activities', groups: [6], icon: Gamepad2 },
  { key: 'travel', groups: [5], icon: Bike },
  { key: 'objects', groups: [7], icon: Lamp },
  { key: 'symbols', groups: [8], icon: Heart },
  { key: 'flags', groups: [9], icon: Flag },
];

/** The bot's emojis that are drawn for buttons, and its type icons, switches and stat arrows, by how their names start. */
const BOT_BUTTON = /^bot_grey_/;
const BOT_MORE = /^bot_(type|switch|stat)_/;

/** An emoji of the list: what's picked, its picture, and the names shown for it. */
interface Item {
  key: string;
  value: string | ServerEmoji;
  picture: string;
  names: string;
  /** Shown, but can't be picked, like an emoji locked since the server lost boosts. */
  isLocked?: boolean;
}

interface Section {
  key: string;
  label: string;
  /** What stands for it in the bar on the side. */
  icon: ReactNode;
  items: Item[];
}

const customItem = (emoji: ServerEmoji): Item => ({
  key: emoji.id,
  value: emoji,
  picture: emojiPicture(written(emoji)),
  names: `:${emoji.name}:`,
  isLocked: emoji.isLocked,
});
const standardItem = (emoji: StandardEmoji): Item => ({
  key: emoji.emoji,
  value: emoji.emoji,
  picture: twemojiUrl(emoji.emoji),
  names: emoji.shortcodes.length > 0 ? emoji.shortcodes.map((code) => `:${code}:`).join(' ') : emoji.label,
});

const matches = (query: string, ...texts: string[]) => !query || texts.some((text) => text.toLowerCase().includes(query));

interface EmojiPickerProps {
  /** The button that opens it. */
  children: ReactNode;
  /** The server, whose emoji are offered with the standard ones. */
  server: Pick<Server, 'name' | 'icon' | 'emojis' | 'botEmojis'>;
  /** Offers the bot's own emojis too, which anything the bot posts can have, but members can't react with. */
  bot?: boolean;
  /** A standard emoji as itself, or one of the server's or the bot's. */
  onPick: (emoji: string | ServerEmoji) => void;
  /** Offers to take the emoji away, for one that has one. */
  onRemove?: () => void;
  /** Leaves the focus where onPick put it, like back in a text, rather than on the button that opened it. */
  keepFocus?: boolean;
}

/** A popup to pick from the server's emoji, the bot's and the standard ones, laid out like Discord's. */
export function EmojiPicker({ children, server, bot = true, onPick, onRemove, keepFocus = false }: EmojiPickerProps) {
  const t = useTranslations('editor.emoji');
  const locale = useLocale();
  const { onPicked, onCloseAutoFocus } = useFocusAfterPick();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [hovered, setHovered] = useState<Item | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const standard = useStandardEmojis(locale, open);

  const close = () => {
    setOpen(false);
    setSearch('');
    setHovered(null);
    setCurrent(null);
  };
  const pick = (emoji: string | ServerEmoji) => {
    if (keepFocus) onPicked();
    close();
    onPick(emoji);
  };

  const query = search.trim().toLowerCase().replaceAll(':', '');
  const sections = useMemo(() => {
    const bots = bot ? server.botEmojis.filter((emoji) => matches(query, emoji.name)) : [];
    const customSection = (key: string, label: string, emojis: ServerEmoji[], icon: ReactNode): Section => ({
      key,
      label,
      icon,
      items: emojis.map(customItem),
    });
    const result: Section[] = [
      customSection(
        'server',
        server.name,
        // Locked ones last, like on Discord. Sorting keeps the order within each
        server.emojis.filter((emoji) => matches(query, emoji.name)).toSorted((a, b) => Number(a.isLocked ?? false) - Number(b.isLocked ?? false)),
        <ServerIcon name={server.name} icon={server.icon} className='size-6 rounded-md' />,
      ),
      customSection(
        'bot',
        t('bot'),
        bots.filter((emoji) => !BOT_BUTTON.test(emoji.name) && !BOT_MORE.test(emoji.name)),
        <Bot className='size-5' />,
      ),
      customSection(
        'botButtons',
        t('botButtons'),
        bots.filter((emoji) => BOT_BUTTON.test(emoji.name)),
        <MousePointerClick className='size-5' />,
      ),
      customSection(
        'botMore',
        t('botMore'),
        bots.filter((emoji) => BOT_MORE.test(emoji.name)),
        <Shapes className='size-5' />,
      ),
      ...STANDARD_SECTIONS.map(({ key, groups, icon: Icon }) => ({
        key,
        label: t(`groups.${key}`),
        icon: <Icon className='size-5' />,
        items: (standard ?? [])
          .filter((emoji) => groups.includes(emoji.group) && matches(query, emoji.label, ...emoji.tags, ...emoji.shortcodes))
          .map(standardItem),
      })),
    ];
    return result.filter((section) => section.items.length > 0);
  }, [server, bot, standard, query, t]);
  const items = sections.flatMap((section) => section.items);
  const first = items.find((item) => !item.isLocked);
  const shown = hovered ?? items[0];
  const active = current ?? sections[0]?.key;

  const jump = (key: string) => {
    const box = list.current;
    const header = box?.querySelector<HTMLElement>(`[data-section='${key}']`);
    if (box && header) box.scrollTop = header.parentElement?.offsetTop ?? 0;
  };
  // The section at the top of the list is lit in the bar on the side
  const follow = () => {
    const box = list.current;
    if (!box) return;
    let top = sections[0]?.key ?? null;
    for (const header of box.querySelectorAll<HTMLElement>('[data-section]')) {
      if ((header.parentElement?.offsetTop ?? 0) <= box.scrollTop) top = header.dataset.section ?? top;
    }
    setCurrent(top);
  };

  // The arrow keys move between the emoji, like on Discord
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };
    const step = steps[event.key];
    if (!step || !list.current) return;
    const cells = [...list.current.querySelectorAll<HTMLButtonElement>('[data-cell]')];
    const at = cells.indexOf(document.activeElement as HTMLButtonElement);
    const next = cells[Math.min(Math.max(at + step, 0), cells.length - 1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
  };

  return (
    <Popover open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        aria-label={t('pick')}
        align='start'
        className='w-96 max-w-(--radix-popover-content-available-width) gap-0 overflow-hidden p-0'
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className='shrink-0 border-b p-2'>
          <InputGroup>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setHovered(null);
                setCurrent(null);
                if (list.current) list.current.scrollTop = 0;
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && first) {
                  event.preventDefault();
                  pick(first.value);
                }
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  list.current?.querySelector<HTMLButtonElement>('[data-cell]')?.focus();
                }
              }}
              placeholder={t('search')}
              aria-label={t('search')}
            />
          </InputGroup>
        </div>
        <div className='flex h-80 min-h-0'>
          <nav
            aria-label={t('sections')}
            className='flex shrink-0 [scrollbar-width:none] flex-col items-center gap-1 overflow-y-auto border-r bg-muted/50 p-1.5'
          >
            {sections.map((section) => (
              <button
                key={section.key}
                type='button'
                title={section.label}
                aria-label={section.label}
                data-active={section.key === active || undefined}
                onClick={() => jump(section.key)}
                className='flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-active:bg-accent data-active:text-foreground'
              >
                {section.icon}
              </button>
            ))}
          </nav>
          <div ref={list} onScroll={follow} onKeyDown={move} className='relative min-w-0 flex-1 [scrollbar-width:thin] overflow-y-auto px-2 pb-2'>
            {sections.map((section) => (
              <section key={section.key} aria-label={section.label}>
                <h3 data-section={section.key} className='sticky top-0 z-10 truncate bg-popover pt-2 pb-1 text-xs font-medium text-muted-foreground'>
                  {section.label}
                </h3>
                <div className='grid grid-cols-8'>
                  {section.items.map((item) => (
                    <button
                      key={item.key}
                      type='button'
                      data-cell
                      tabIndex={item === items[0] ? 0 : -1}
                      title={item.isLocked ? `${item.names} ${t('lockedHint')}` : item.names}
                      aria-label={item.isLocked ? `${item.names} ${t('lockedHint')}` : item.names}
                      // Still focusable, so the footer can say why it can't be picked
                      aria-disabled={item.isLocked || undefined}
                      onClick={() => !item.isLocked && pick(item.value)}
                      onMouseEnter={() => setHovered(item)}
                      onFocus={() => setHovered(item)}
                      className='relative flex aspect-square items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-disabled:cursor-not-allowed'
                    >
                      <img src={item.picture} alt='' className={cn('size-3/4 object-contain', item.isLocked && 'opacity-40 grayscale')} loading='lazy' />
                      {item.isLocked && <Lock aria-hidden className='absolute size-1/3 text-foreground' />}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {sections.length === 0 && <p className='flex h-full items-center justify-center text-muted-foreground'>{standard ? t('none') : t('loading')}</p>}
          </div>
        </div>
        <div className='flex h-12 shrink-0 items-center gap-2 border-t bg-muted/50 px-3'>
          {shown && (
            <>
              <img src={shown.picture} alt='' className='size-7 shrink-0 object-contain' />
              <span className='min-w-0 truncate font-medium'>{shown.names}</span>
              {shown.isLocked && (
                <span className='flex shrink-0 items-center gap-1 text-sm text-muted-foreground'>
                  <Lock aria-hidden className='size-3.5 shrink-0' />
                  {t('locked')}
                </span>
              )}
            </>
          )}
          {onRemove && (
            <Button
              variant='ghost'
              size='sm'
              className='ml-auto shrink-0'
              onClick={() => {
                close();
                onRemove();
              }}
            >
              {t('remove')}
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** The emoji of a button, picked with a button in its label's field. */
export function ButtonEmoji({
  value,
  server,
  onChange,
}: {
  value: string | null;
  server: EmojiPickerProps['server'];
  onChange: (emoji: string | null) => void;
}) {
  const t = useTranslations('editor.emoji');
  return (
    <EmojiPicker
      server={server}
      onPick={(emoji) => onChange(typeof emoji === 'string' ? emoji : written(emoji))}
      onRemove={value ? () => onChange(null) : undefined}
    >
      <InputGroupButton size='icon-xs' aria-label={value ? t('change') : t('pick')} title={value ? t('change') : t('pick')}>
        {value ? <PickedEmoji emoji={value} server={server} /> : <SmilePlus />}
      </InputGroupButton>
    </EmojiPicker>
  );
}
