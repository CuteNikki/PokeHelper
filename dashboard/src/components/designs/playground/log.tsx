'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { useTrainer } from '@/components/designs/playground/trainer';
import { type Person, PersonMessage } from '@/components/home/discord';

/** What was written in a room so far, always scrolled to the newest. */
export function Log({ label, count, children }: { label: string; /** How many messages there are. */ count: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Only the log itself, as scrollIntoView would move the page too
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [count]);
  return (
    <div
      ref={ref}
      role='log'
      aria-label={label}
      tabIndex={0}
      className='min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
    >
      <div className='discord-view flex min-h-full flex-col justify-end gap-4 p-4 text-discord-text sm:p-5'>{children}</div>
    </div>
  );
}

/** The picture of whoever plays: the first letter of their name. */
export function Initial({ name, className }: { name: string; className: string }) {
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full bg-sun font-heading font-extrabold text-sun-foreground', className)}>
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

/** A message of someone in the log, or of whoever plays, by the name they gave. */
export function Line({ from, isNew = false, children }: { from: Person | 'you'; /** Whether it just came in. */ isNew?: boolean; children: React.ReactNode }) {
  const t = useTranslations('designs.playground');
  const { name, color } = useTrainer();
  const you = name || t('you');
  return (
    <div className={cn(isNew && 'animate-arrive motion-reduce:animate-none')}>
      {from === 'you' ? (
        <PersonMessage name={you} color={color} picture={<Initial name={you} className='size-10 text-lg' />}>
          {children}
        </PersonMessage>
      ) : (
        <PersonMessage from={from}>{children}</PersonMessage>
      )}
    </div>
  );
}

/** Where something is written into a room, under its log. */
export function Composer({ onSubmit, children }: { onSubmit: () => void; children: React.ReactNode }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className='flex flex-wrap items-center gap-2 border-t bg-card p-3 sm:p-4'
    >
      {children}
    </form>
  );
}
