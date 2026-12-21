'use client';

import { cn } from 'cn';
import { ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { toHex } from '@/components/editor/color-picker';
import { AppTag, ExternalIcon } from '@/components/editor/discord-icons';
import { LocalTime } from '@/components/local-time';
import { emojiImage, markdown, type Names } from '@/lib/discord/markdown';
import { isBox } from '@/lib/discord/parts';
import type { Block, Box, DefaultText, MessageButton, MessageContent, Picture, SlotViews } from '@/lib/message';
import { filledLink, urlOf } from '@/lib/message';
import { lockedEmoji } from '@/lib/locked-emojis';
import { cardRatio, useDrawnCard } from '@/lib/cards';
import { namesToMentions } from '@/lib/mentions';
import { fillPlaceholders, hasPlaceholders, isLinkTemplate, type MessageData } from '@/lib/placeholders';

/** A message of the bot in a Discord chat, around what's in it. */
export function MessageFrame({ bot, time, children }: { bot: MessageData['bot']; time: number; children: React.ReactNode }) {
  return (
    <div className='discord-view overflow-hidden rounded-xl border'>
      <div className='chat'>
        {/* A narrow window has no room for the avatar beside the message */}
        <div className='message max-sm:pl-4!'>
          {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
          <img className='avatar max-sm:hidden' src={bot.avatar} alt='' />
          <div className='header'>
            {/* The bot's name on the server can be long, which in a narrow window would run under the time */}
            <span className='username min-w-0 truncate'>{bot.name}</span>
            <AppTag />
            <span className='time shrink-0'>
              <LocalTime time={time} format={{ timeStyle: 'short' }} />
            </span>
          </div>
          <div className='accessories'>{children}</div>
        </div>
      </div>
    </div>
  );
}

interface MessagePreviewProps {
  content: MessageContent;
  data: MessageData;
  names: Names;
  defaultText: DefaultText;
  /** The color of a box that has none picked, or null if it then has none. */
  defaultColor: number | null;
  slots: SlotViews;
  /** What Discord shows under the message, like its reactions. */
  below?: React.ReactNode;
  /** Opens a part in the list under the preview. */
  onOpen: (id: string) => void;
}

/** The message as Discord shows it, which only shows it: it's changed in the list under it, and clicking a part opens it there. */
export function MessagePreview({ content, data, names, defaultText, defaultColor, slots, below, onOpen }: MessagePreviewProps) {
  /** The boxes that are spoilers which were clicked, as Discord shows them then. */
  const t = useTranslations('editor.preview');
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const view = { data, names, defaultText, slots, onOpen };

  return (
    <MessageFrame bot={data.bot} time={data.now}>
      <div className='components'>
        {content.parts.map((part) => {
          if (!isBox(part)) return <BlockView key={part.id} block={part} {...view} />;
          // Discord leaves out an empty box, but here it's where blocks go
          const box = <BoxView box={part} color={part.color ?? defaultColor} {...view} />;
          if (!part.spoiler || revealed.has(part.id)) return <div key={part.id}>{box}</div>;
          const reveal = () => setRevealed((current) => new Set(current).add(part.id));
          // Not a button, as the box can have buttons in it, like a picture's own spoiler. Until it's shown, nothing in it can be used
          return (
            <div
              key={part.id}
              data-site-ui
              role='button'
              tabIndex={0}
              aria-label={t('showSpoiler')}
              className='spoiler-box block cursor-pointer text-left'
              onClick={reveal}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                reveal();
              }}
            >
              <span className='spoiler-warning'>{t('spoiler')}</span>
              <div className='spoiler-inner' inert>
                {box}
              </div>
            </div>
          );
        })}
        {content.parts.length === 0 && <p className='markup text-(--text-muted)'>{t('nothing')}</p>}
      </div>
      {below}
    </MessageFrame>
  );
}

interface ViewProps {
  data: MessageData;
  names: Names;
  defaultText: DefaultText;
  slots: SlotViews;
  onOpen: (id: string) => void;
}

function BoxView({ box, color, ...view }: ViewProps & { box: Box; color: number | null }) {
  const t = useTranslations('editor.preview');
  return (
    <div className={cn('container', color !== null && 'accent')} style={color === null ? undefined : ({ '--accent': toHex(color) } as React.CSSProperties)}>
      {box.blocks.map((block) => (
        <BlockView key={block.id} block={block} {...view} />
      ))}
      {box.blocks.length === 0 && <p className='markup text-(--text-muted)'>{t('emptyBox')}</p>}
    </div>
  );
}

/** A block, which opens it in the list when clicked. */
function BlockView({ block, onOpen, ...view }: ViewProps & { block: Block }) {
  return (
    // Only a shortcut for the pointer: the keyboard opens it in the list, which has every part too
    <div className='cursor-pointer rounded-sm outline-offset-4 hover:outline-1 hover:outline-(--text-muted)' onClick={() => onOpen(block.id)}>
      <BlockContent block={block} {...view} />
    </div>
  );
}

/** A text as Discord shows it. Made by the bot's own markdown code, which escapes what it's given and only links http(s). */
function TextView({ text, data, names }: { text: string; data: MessageData; names: Names }) {
  const t = useTranslations('editor.preview');
  if (!text.trim()) return <p className='markup text-(--text-muted)'>{t('emptyText')}</p>;
  const html = markdown(fillPlaceholders(namesToMentions(text, data.server), data), names);
  return <div className='markup text-display' dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Where a picture is: beside a text, alone in a gallery, or in one of a gallery's frames, which sets its size. */
type PictureLayout = 'thumbnail' | 'single' | 'frame';

/** What a picture that isn't there yet takes up, like Discord's empty video frame where it's alone. */
const EMPTY_SIZES: Record<PictureLayout, string> = {
  thumbnail: 'thumbnail',
  single: 'aspect-video w-80 max-w-full',
  frame: 'size-full',
};

function PictureView({ picture, data, layout }: { picture: Picture; data: MessageData; layout: PictureLayout }) {
  const t = useTranslations('editor.preview');
  const [isRevealed, setIsRevealed] = useState(false);
  const card = 'card' in picture.source ? picture.source.card : null;
  const drawn = useDrawnCard(card, data.cards);
  const url = card ? (drawn.answer?.picture ?? null) : urlOf(picture, data);
  // Until it's drawn the first time, as big as it will be, so nothing moves once it's there
  if (card && !url && data.cards) {
    return (
      <span
        className={cn('grid w-full place-content-center rounded-lg bg-(--background-mod-subtle) text-xs text-(--text-muted)', !drawn.error && 'animate-pulse')}
        style={{ aspectRatio: cardRatio(data.cards.options, card) }}
      >
        {drawn.error ? t('cardFailed') : t('drawingCard')}
      </span>
    );
  }
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- Any link someone gives, which Next can't resize
    const image = <img src={url} alt={picture.description ?? ''} referrerPolicy='no-referrer' className={cn(layout === 'thumbnail' && 'thumbnail')} />;
    if (!picture.spoiler || isRevealed) return image;
    // Blurred until it's clicked, like Discord, which doesn't open the block as a click elsewhere does
    return (
      <button
        type='button'
        aria-label={t('showPictureSpoiler')}
        className='spoiler-box block cursor-pointer'
        onClick={(event) => {
          event.stopPropagation();
          setIsRevealed(true);
        }}
      >
        <span className='spoiler-warning'>{t('spoiler')}</span>
        <span className='spoiler-inner block'>{image}</span>
      </button>
    );
  }
  return (
    <span
      className={cn(
        'grid place-content-center justify-items-center gap-1 rounded-lg border border-dashed border-current p-2 text-center text-xs text-(--text-muted)',
        EMPTY_SIZES[layout],
      )}
    >
      <ImageIcon className='size-5' />
      {t('noPicture')}
    </span>
  );
}

function ButtonView({ button, data, names }: { button: MessageButton; data: MessageData; names: Names }) {
  const t = useTranslations('editor.preview');
  // Discord makes link buttons grey
  const color = button.action.type === 'link' ? 'secondary' : button.color;
  // Plain, as Discord shows no markdown or mentions in a label
  // Left out while it's locked, like the bot does, which shows its name when there's nothing else
  const locked = lockedEmoji(button.emoji, data.server);
  const emoji = locked ? null : button.emoji;
  const label = (button.label && fillPlaceholders(button.label, data, 'plain').trim()) || (locked && locked.name);
  // Left out like the bot does, when its link isn't one once filled in. One that's still being written stays, to show where it is
  if (button.action.type === 'link' && hasPlaceholders(data) && isLinkTemplate(button.action.url) && !filledLink(button.action.url, data)) return null;
  return (
    <span className={cn('button', color)}>
      {/* Made by the same markdown code as the text, which escapes what it's given */}
      {emoji && <span className='contents' dangerouslySetInnerHTML={{ __html: emojiImage(emoji, names) }} />}
      {(label || !emoji) && <span className='label'>{label || t('noLabel')}</span>}
      {button.action.type === 'link' && <ExternalIcon />}
    </span>
  );
}

/** Pictures laid out like Discord's gallery, the same as gallery() in the preview's components.ts. */
function Gallery({ pictures, data }: { pictures: Picture[]; data: MessageData }) {
  const items = (list: Picture[]) =>
    list.map((picture) => (
      <div key={picture.id} className='gallery-item'>
        <div className='gallery-frame'>
          <PictureView picture={picture} data={data} layout='frame' />
        </div>
      </div>
    ));
  if (pictures.length === 1) {
    const picture = <PictureView picture={pictures[0]} data={data} layout='single' />;
    // The gallery is as wide as its picture, so an empty one would keep its full width in a narrow window
    const isEmpty = !urlOf(pictures[0], data);
    return <div className='gallery-line'>{isEmpty ? picture : <div className='gallery single'>{picture}</div>}</div>;
  }
  if (pictures.length === 3) {
    return (
      <div className='gallery'>
        <div className='gallery-three'>
          {items(pictures.slice(0, 1))}
          <div className='gallery-stack'>{items(pictures.slice(1))}</div>
        </div>
      </div>
    );
  }
  if (pictures.length === 4) {
    return (
      <div className='gallery'>
        <div className='gallery-four'>{items(pictures)}</div>
      </div>
    );
  }
  // More fill rows of three, under one wide picture or a pair for what doesn't fit
  const top = pictures.length % 3;
  const rest = pictures.slice(top);
  return (
    <div className='gallery'>
      {top > 0 && <div className={top === 1 ? 'gallery-wide' : 'gallery-pair'}>{items(pictures.slice(0, top))}</div>}
      {rest.length > 0 && <div className='gallery-grid'>{items(rest)}</div>}
    </div>
  );
}

function BlockContent({ block, data, names, defaultText, slots }: Omit<ViewProps, 'onOpen'> & { block: Block }) {
  const t = useTranslations('editor.preview');
  switch (block.type) {
    case 'text': {
      const text = <TextView text={block.text ?? defaultText(block.id) ?? ''} data={data} names={names} />;
      const { accessory } = block;
      if (!accessory) return text;
      return (
        <div className='section'>
          <div className='section-text'>{text}</div>
          <div className='accessory'>
            {accessory.type === 'picture' ? (
              <PictureView picture={accessory.picture} data={data} layout='thumbnail' />
            ) : (
              <ButtonView button={accessory.button} data={data} names={names} />
            )}
          </div>
        </div>
      );
    }
    case 'pictures':
      if (block.pictures.length === 0) return <p className='markup text-(--text-muted)'>{t('noPictures')}</p>;
      return <Gallery pictures={block.pictures} data={data} />;
    case 'slot':
      return slots[block.slot]?.view;
    case 'divider':
      return <div className={cn('separator', block.spacing, block.line && 'divider')} />;
    case 'buttons':
      if (block.buttons.length === 0) return <p className='markup text-(--text-muted)'>{t('noButtons')}</p>;
      return (
        <div className='action-row'>
          {block.buttons.map((button) => (
            <ButtonView key={button.id} button={button} data={data} names={names} />
          ))}
        </div>
      );
  }
}
