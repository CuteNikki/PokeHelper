'use client';

import { cn } from 'cn';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Skeleton } from '@/components/ui/skeleton';
import { useLeaving } from '@/components/unsaved-provider';

/** A row that's dragged can reach out of it. */
const LIST = 'grid grid-cols-1 divide-y overflow-hidden rounded-xl border has-data-dragging:overflow-visible';
const ROW = 'flex items-center gap-3 p-3';
const TEXT = 'flex min-w-0 flex-1 gap-x-3 gap-y-1 max-sm:flex-col sm:items-center';

interface ItemListProps {
  count: number;
  /** How many there can be, shown under the list unless it has a footer. */
  max?: number;
  /** What's under the list instead of how many there are of how many there can be, like page buttons. */
  footer?: React.ReactNode;
  /** What it says while there are none. */
  none: string;
  /** An ItemRow for each. */
  children: React.ReactNode;
}

/** What a server has several of, like role menus, which each have their own page. */
export function ItemList({ count, max, footer, none, children }: ItemListProps) {
  const t = useTranslations('pickers');
  return (
    <div className='grid grid-cols-1 gap-2'>
      {count > 0 ? (
        <ul className={LIST}>{children}</ul>
      ) : (
        <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>{none}</p>
      )}
      {footer ?? <p className='text-right text-xs text-muted-foreground tabular-nums'>{t('count', { count, max: max ?? count })}</p>}
    </div>
  );
}

/** How an item is: fine, not done or turned off, with something to do, or broken. */
export type Tone = 'good' | 'idle' | 'open' | 'bad';
const TONES: Record<Tone, string> = { good: 'bg-discord-green', idle: 'bg-muted-foreground/40', open: 'bg-amber-500', bad: 'bg-destructive' };

interface ItemRowProps {
  href: string;
  icon: LucideIcon;
  /** A picture instead of the icon, like an emoji's. */
  picture?: string;
  /** What the icon says, or none if the text does already. */
  iconLabel?: string;
  name: string;
  hint: string;
  /** How it is, for things that can be fine or not, or none. */
  state?: { tone: Tone; label: string };
  /** Whether it goes somewhere else, like Discord, which opens in a new tab. */
  external?: boolean;
}

export const ItemRow = (props: ItemRowProps) => (
  <li>
    <ItemLink {...props} />
  </li>
);

/** The link to an item's page, for rows that have something beside it, like a handle to drag them. */
export function ItemLink({ href, icon: Icon, picture, iconLabel, name, hint, state, external, className }: ItemRowProps & { className?: string }) {
  const { leaveLink } = useLeaving();
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : { onClick: leaveLink })}
      className={cn(
        ROW,
        'transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        className,
      )}
    >
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element -- Emoji pictures are tiny and come in the size they're shown in
        <img src={picture} alt={iconLabel ?? ''} className='size-5 shrink-0 object-contain' />
      ) : (
        <Icon {...(iconLabel ? { role: 'img', 'aria-label': iconLabel } : { 'aria-hidden': true })} className='size-5 shrink-0 text-muted-foreground' />
      )}
      {/* On phones the state has a line of its own, as a long one would leave no room for the name */}
      <span className={TEXT}>
        <span className='grid min-w-0 flex-1'>
          <span className='truncate text-sm font-medium'>{name}</span>
          <span className='truncate text-xs text-muted-foreground'>{hint}</span>
        </span>
        {state && (
          // A long one, like a channel's name, leaves the name half of the row
          <span className='flex max-w-full min-w-0 items-center gap-1.5 text-xs text-muted-foreground sm:max-w-1/2 sm:shrink-0'>
            <span className={cn('size-2 shrink-0 rounded-full', TONES[state.tone])} />
            <span className='truncate'>{state.label}</span>
          </span>
        )}
      </span>
      <ChevronRight className='size-4 shrink-0 text-muted-foreground' />
    </a>
  );
}

/** How many items the list shows while it loads. */
const LOADING_ITEMS = 2;

/**
 * @param footer What's under the list instead of how many there are.
 * @param hasState Whether the rows say how each one is, which they do unless they have no state.
 */
export function ItemListSkeleton({ footer, hasState = true }: { footer?: React.ReactNode; hasState?: boolean }) {
  return (
    <div className='grid grid-cols-1 gap-2'>
      <ul className={LIST}>
        {Array.from({ length: LOADING_ITEMS }, (_, index) => (
          <li key={index} className={ROW}>
            <Skeleton className='size-5 shrink-0' />
            <span className={TEXT}>
              <span className='grid flex-1'>
                <span className='flex h-5 items-center'>
                  <Skeleton className='h-4 w-28' />
                </span>
                <span className='flex h-4 items-center'>
                  <Skeleton className='h-3 w-36' />
                </span>
              </span>
              {hasState && (
                <span className='flex h-4 items-center'>
                  <Skeleton className='h-3 w-10' />
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {footer ?? <Skeleton className='ml-auto h-4 w-12' />}
    </div>
  );
}
