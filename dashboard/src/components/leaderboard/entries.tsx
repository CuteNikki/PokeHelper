import type { PublicPerson, ServerSummary } from 'bot/api';
import { cn } from 'cn';
import { UserRound } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import Link from 'next/link';

import { Crown } from '@/components/leaderboard/crown';
import { ServerIcon } from '@/components/server-icon';
import { order } from '@/lib/order';

/** Someone's or a server's place on a leaderboard, with everything already in words. */
export interface Standing {
  rank: number;
  who: PublicPerson | ServerSummary;
  /** What they're ranked by, like a level. */
  value: string;
  /** More about it, next to the value. */
  detail: string;
  /** More about it under the name. On the podium, there's only room for a server's. */
  note?: React.ReactNode;
  /** Where a click leads. */
  href?: string;
  /** Whether it's whoever is looking. */
  isViewer?: boolean;
}

/** How many stand on the podium. */
const PODIUM = 3;
/** How many places in the list one step of the podium takes to come in. */
const STEP_GAP = 2;
/** The places after this one come in together with it, so nobody waits for the end of a long list. */
const MAX_WAITING = 8;

/** Each place's color and how tall its step is. The list is in order, but the first stands in the middle. */
const STEPS = [
  { place: 'order-2 pb-10', ring: 'ring-amber-400', badge: 'bg-amber-400 text-amber-950' },
  { place: 'order-1 pb-5', ring: 'ring-slate-400', badge: 'bg-slate-300 text-slate-900' },
  { place: 'order-3 pb-5', ring: 'ring-bronze', badge: 'bg-bronze text-amber-950' },
];

const isServer = (who: Standing['who']): who is ServerSummary => typeof who !== 'string' && 'id' in who;

/** Someone's picture or a server's icon, or a blank one for those who aren't shown. */
function Picture({ who, className }: { who: Standing['who']; className?: string }) {
  if (isServer(who)) return <ServerIcon name={who.name} icon={who.icon} className={className} />;
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-muted-foreground', className)}>
      {typeof who === 'string' ? (
        <UserRound className='size-1/2' />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
        <img src={who.avatar} alt='' referrerPolicy='no-referrer' className='size-full object-cover' />
      )}
    </span>
  );
}

function Name({ who, href, className }: { who: Standing['who']; href?: string; className?: string }) {
  const t = useTranslations('leaderboard.person');
  if (typeof who === 'string') return <span className={cn('truncate text-muted-foreground italic', className)}>{t(who)}</span>;
  return (
    <span className={cn('truncate', className)}>
      {href ? (
        // The whole place can be clicked, not only the name
        <Link
          href={href}
          prefetch={false}
          className='outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset'
        >
          {who.name}
        </Link>
      ) : (
        who.name
      )}
    </span>
  );
}

/** The way to the next level. What it shows is next to it in words, except for how far it is. */
export function Progress({ level, progress }: { level: number; progress: number }) {
  const t = useTranslations('leaderboard');
  const percent = Math.floor(progress * 100);
  return (
    <span
      role='progressbar'
      aria-label={t('progress', { level: level + 1 })}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className='block h-1.5 max-w-60 overflow-hidden rounded-full bg-muted'
    >
      <span className='block h-full reveal-place rounded-full bg-primary [--place:var(--animate-fill)]' style={{ width: `${percent}%` }} />
    </span>
  );
}

/** The first three, side by side with the first one in the middle and higher. */
function Podium({ standings }: { standings: Standing[] }) {
  return (
    <ol className='mt-18 grid grid-cols-3 items-end gap-2 sm:gap-4'>
      {standings.map(({ rank, who, value, detail, note, href, isViewer }, index) => (
        <li
          key={rank}
          // The third comes in first, and the winner last
          style={order((PODIUM - 1 - index) * STEP_GAP)}
          className={cn(
            'group relative flex min-w-0 reveal-place flex-col items-center rounded-2xl border bg-card px-2 text-center shadow-lg shadow-primary/5 sm:px-4 dark:shadow-black/20',
            STEPS[index].place,
            href && 'lift',
            isViewer && 'border-primary',
          )}
        >
          <span className='relative -mt-8'>
            {index === 0 && (
              <span
                aria-hidden
                style={order(PODIUM * STEP_GAP + STEP_GAP)}
                className='absolute inset-x-0 -top-7 flex reveal-place justify-center [--place:var(--animate-crown)]'
              >
                <Crown className='size-7 origin-bottom fill-amber-400 text-amber-500 group-hover:animate-hop motion-reduce:animate-none' />
              </span>
            )}
            <Picture who={who} className={cn('size-16 ring-4 sm:size-20', isServer(who) && 'rounded-2xl text-xl', STEPS[index].ring)} />
            <span
              style={order((PODIUM - index) * STEP_GAP)}
              className={cn(
                'absolute -bottom-2 left-1/2 grid size-6 -translate-x-1/2 reveal-place place-items-center rounded-full text-xs font-bold tabular-nums [--place:var(--animate-pop)]',
                STEPS[index].badge,
              )}
            >
              {rank}
            </span>
          </span>
          <Name who={who} href={href} className='mt-4 max-w-full font-heading font-extrabold sm:text-lg' />
          <span className='mt-1 text-sm font-medium tabular-nums'>{value}</span>
          <span className='text-xs text-muted-foreground tabular-nums sm:text-sm'>{detail}</span>
          {isServer(who) && note}
        </li>
      ))}
    </ol>
  );
}

/** A place in the list under the podium. */
function Row({ rank, who, value, detail, note, href, isViewer, index }: Standing & { index: number }) {
  const format = useFormatter();
  return (
    <li
      style={order(index)}
      className={cn(
        'relative flex reveal-place items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5',
        href && 'transition-colors hover:bg-muted/50',
        isViewer && 'bg-primary/10',
      )}
    >
      <span className='w-8 shrink-0 text-right text-sm font-medium text-muted-foreground tabular-nums'>{format.number(rank)}</span>
      <Picture who={who} className='size-10' />
      <span className='grid min-w-0 flex-1 gap-1.5'>
        <Name who={who} href={href} className='font-medium' />
        {note}
      </span>
      <span className='grid shrink-0 text-right tabular-nums'>
        <span className='text-sm font-medium'>{value}</span>
        <span className='text-xs text-muted-foreground'>{detail}</span>
      </span>
    </li>
  );
}

/**
 * A page of a leaderboard, with the first three on a podium.
 * @param children What's above the list, in the same card.
 */
export function Standings({ label, standings, children }: { label: string; standings: Standing[]; children?: React.ReactNode }) {
  // Only with someone on each step
  const podium = standings[0]?.rank === 1 && standings.length >= PODIUM ? standings.slice(0, PODIUM) : [];
  const rows = standings.slice(podium.length);
  return (
    <>
      {podium.length > 0 && <Podium standings={podium} />}
      {(rows.length > 0 || children) && (
        <section
          aria-label={label}
          style={order(podium.length)}
          className='mt-6 reveal-place overflow-hidden rounded-2xl border bg-card shadow-lg shadow-primary/5 dark:shadow-black/20'
        >
          {children}
          {rows.length > 0 && (
            <ol start={rows[0].rank} className='divide-y'>
              {rows.map((standing, index) => (
                <Row key={standing.rank} {...standing} index={(podium.length > 0 ? PODIUM * STEP_GAP : 0) + Math.min(index, MAX_WAITING)} />
              ))}
            </ol>
          )}
        </section>
      )}
    </>
  );
}
