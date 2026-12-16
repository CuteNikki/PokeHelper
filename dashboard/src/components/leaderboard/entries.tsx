import type { PublicLeaderboardEntry } from 'bot/api';
import { cn } from 'cn';
import { Crown, UserRound } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

/** How many stand on the podium. */
export const PODIUM = 3;

/** Each place's color and how tall its step is. The list is in order, but the first stands in the middle. */
const STEPS = [
  { place: 'order-2 pb-10', ring: 'ring-amber-400', badge: 'bg-amber-400 text-amber-950' },
  { place: 'order-1 pb-5', ring: 'ring-slate-400', badge: 'bg-slate-300 text-slate-900' },
  { place: 'order-3 pb-5', ring: 'ring-orange-700', badge: 'bg-orange-700 text-white' },
];

/** Someone's picture, or a blank one for those who aren't shown. */
function Avatar({ person, className }: { person: PublicLeaderboardEntry['person']; className?: string }) {
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-muted-foreground', className)}>
      {typeof person === 'string' ? (
        <UserRound className='size-1/2' />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
        <img src={person.avatar} alt='' referrerPolicy='no-referrer' className='size-full object-cover' />
      )}
    </span>
  );
}

function Name({ person, className }: { person: PublicLeaderboardEntry['person']; className?: string }) {
  const t = useTranslations('leaderboard.person');
  return typeof person === 'string' ? (
    <span className={cn('truncate text-muted-foreground italic', className)}>{t(person)}</span>
  ) : (
    <span className={cn('truncate', className)}>{person.name}</span>
  );
}

/** The way to the next level. What it shows is next to it in words, except for how far it is. */
function Progress({ entry, className }: { entry: PublicLeaderboardEntry; className?: string }) {
  const t = useTranslations('leaderboard');
  const percent = Math.floor(entry.progress * 100);
  return (
    <span
      role='progressbar'
      aria-label={t('progress', { level: entry.level + 1 })}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('block h-1.5 overflow-hidden rounded-full bg-muted', className)}
    >
      <span className='block h-full rounded-full bg-primary' style={{ width: `${percent}%` }} />
    </span>
  );
}

/** The first three, side by side with the first one in the middle and higher. */
export function Podium({ entries, viewerRank }: { entries: PublicLeaderboardEntry[]; viewerRank?: number }) {
  const t = useTranslations('leaderboard');
  const format = useFormatter();
  return (
    <ol className='mt-14 grid grid-cols-3 items-end gap-2 sm:gap-4'>
      {entries.map((entry, index) => (
        <li
          key={entry.rank}
          className={cn(
            'relative flex min-w-0 flex-col items-center rounded-2xl border bg-card px-2 text-center shadow-lg shadow-primary/5 sm:px-4 dark:shadow-black/20',
            STEPS[index].place,
            entry.rank === viewerRank && 'border-primary',
          )}
        >
          <span className='relative -mt-8'>
            {index === 0 && <Crown aria-hidden className='absolute -top-7 left-1/2 size-7 -translate-x-1/2 fill-amber-400 text-amber-500' />}
            <Avatar person={entry.person} className={cn('size-16 ring-4 sm:size-20', STEPS[index].ring)} />
            <span
              className={cn(
                'absolute -bottom-2 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full text-xs font-bold tabular-nums',
                STEPS[index].badge,
              )}
            >
              {entry.rank}
            </span>
          </span>
          <Name person={entry.person} className='mt-4 max-w-full font-heading font-extrabold sm:text-lg' />
          <span className='mt-1 text-sm font-medium'>{t('level', { level: entry.level })}</span>
          <span className='text-xs text-muted-foreground tabular-nums sm:text-sm'>{t('xp', { xp: format.number(entry.xp) })}</span>
        </li>
      ))}
    </ol>
  );
}

/** Someone's place in the list under the podium. */
export function Row({ entry, isViewer }: { entry: PublicLeaderboardEntry; isViewer: boolean }) {
  const t = useTranslations('leaderboard');
  const format = useFormatter();
  return (
    <li className={cn('flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5', isViewer && 'bg-primary/10')}>
      <span className='w-8 shrink-0 text-right text-sm font-medium text-muted-foreground tabular-nums'>{format.number(entry.rank)}</span>
      <Avatar person={entry.person} className='size-10' />
      <span className='grid min-w-0 flex-1 gap-1.5'>
        <Name person={entry.person} className='font-medium' />
        <Progress entry={entry} className='max-w-60' />
      </span>
      <span className='grid shrink-0 text-right'>
        <span className='text-sm font-medium'>{t('level', { level: entry.level })}</span>
        <span className='text-xs text-muted-foreground tabular-nums'>{t('xp', { xp: format.number(entry.xp) })}</span>
      </span>
    </li>
  );
}
