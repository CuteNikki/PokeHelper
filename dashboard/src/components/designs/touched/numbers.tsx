import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { getFormatter, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { Title } from '@/components/designs/touched/hero';
import { Reveal } from '@/components/motion';
import { ServerIcon } from '@/components/server-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchHome } from '@/lib/bot';

const STATS = ['servers', 'members', 'commands', 'uses'] as const;

/** The numbers on one card, which sits on the hills of the first screen. */
function Panel({ values, since, className }: { values: React.ReactNode[]; since: React.ReactNode; className?: string }) {
  const t = useTranslations('home.showcase');
  return (
    <div className={cn('rounded-3xl border bg-card px-5 py-6 shadow-xl shadow-primary/5 sm:px-8 dark:shadow-black/20', className)}>
      <dl className='grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4 lg:divide-x'>
        {STATS.map((key, index) => (
          <div key={key} className='flex flex-col-reverse justify-end gap-1 lg:not-first:pl-6'>
            <dt className='text-sm text-muted-foreground sm:text-base'>{t(`stats.${key}`)}</dt>
            <dd className='font-heading text-3xl font-black tracking-tight tabular-nums sm:text-4xl'>{values[index]}</dd>
          </div>
        ))}
      </dl>
      <p className='mt-5 min-h-[1lh] text-xs text-pretty text-muted-foreground'>{since}</p>
    </div>
  );
}

async function Loaded({ panel, card }: { panel?: string; card?: string }) {
  // Asked on every visit, never while building
  await connection();
  const [home, t, format] = await Promise.all([fetchHome(), getTranslations('home.showcase'), getFormatter()]);
  if (!home) return null;
  const { total, since } = home.usage;
  return (
    <>
      <Panel
        className={panel}
        values={[home.servers, home.members, total.commands, total.interactions].map((value) => format.number(value, { notation: 'compact' }))}
        since={since !== null && t('since', { date: format.dateTime(since, { dateStyle: 'long', timeZone: 'UTC' }) })}
      />
      {/* Its title goes with the servers, so there's none before any is public */}
      {home.showcase.length > 0 && (
        <Reveal className='pt-20 sm:pt-28'>
          <Title highlight={t('highlight')}>{t('title')}</Title>
          <ul className='mt-10 grid reveal-item grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            {home.showcase.map((server) => (
              <li key={server.name} className={cn('flex min-w-0 items-center gap-3 rounded-2xl border bg-card p-4', card)}>
                <ServerIcon name={server.name} icon={server.icon} className='size-12 rounded-xl text-base' />
                <span className='grid min-w-0'>
                  <span className='truncate font-heading font-extrabold'>{server.name}</span>
                  <span className='text-sm text-muted-foreground'>{t('members', { count: server.members })}</span>
                </span>
              </li>
            ))}
          </ul>
        </Reveal>
      )}
    </>
  );
}

/** How much the bot is used and the biggest public servers it's on. Without an answer from the bot, it's left out. */
export function Numbers({ panel, card }: { panel?: string; card?: string }) {
  const waiting = (
    <Panel
      className={panel}
      values={STATS.map((key) => (
        <Skeleton key={key} className='inline-block h-[0.8em] w-[2.5ch] align-middle' />
      ))}
      since={null}
    />
  );
  return (
    <div className='relative shell -mt-8 sm:-mt-12'>
      <Suspense fallback={waiting}>
        <Loaded panel={panel} card={card} />
      </Suspense>
    </div>
  );
}
