'use client';

import { useLocale } from 'next-intl';

import { useTimeZone } from '@/components/local-time';
import { emojiImage } from '@/lib/discord/markdown';
import { namesOf } from '@/lib/discord/names';
import type { MessageData } from '@/lib/placeholders';

interface ReactionMessageProps {
  data: MessageData;
  emoji: string;
  /** How many have reacted, the bot's own reaction included. */
  count: number;
}

/** Someone's message that a giveaway is on, with the reaction people enter with. */
export function ReactionMessage({ data, emoji, count }: ReactionMessageProps) {
  const names = namesOf(data, useLocale(), useTimeZone());
  return (
    <div className='discord-view overflow-hidden rounded-xl border p-4'>
      {/* The page doesn't know what the message says, only that it's there */}
      <div aria-hidden className='mb-3 grid gap-2 *:h-3 *:rounded-full *:bg-current *:opacity-15'>
        <span className='w-4/5' />
        <span className='w-3/5' />
      </div>
      <div className='reactions'>
        <span className='reaction'>
          <span className='contents' dangerouslySetInnerHTML={{ __html: emojiImage(emoji, names) }} />
          <span className='reaction-count'>{count}</span>
        </span>
      </div>
    </div>
  );
}
