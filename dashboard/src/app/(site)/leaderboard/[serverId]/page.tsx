import type { PublicLeaderboardAnswer } from 'bot/api';
import { cn } from 'cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { cache } from 'react';

import { PODIUM, Podium, Row } from '@/components/leaderboard/entries';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { fetchLeaderboard } from '@/lib/bot';
import { leaderboardHref, leaderboardPath, PERIODS } from '@/lib/leaderboard';
import { pageMetadata } from '@/lib/metadata';
import { orNotFound } from '@/lib/servers';
import { getSession } from '@/lib/session';

type Props = PageProps<'/leaderboard/[serverId]'>;

const single = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null);

/** Asked once for the page and its title. The bot falls back to what there is when the address asks for something else. */
const getLeaderboard = cache(async (serverId: string, period: string | null, page: string | null) => {
  const session = await getSession();
  return orNotFound(fetchLeaderboard(serverId, { period, page }, session?.user.id ?? null));
});

async function load({ params, searchParams }: Props) {
  const [{ serverId }, query] = await Promise.all([params, searchParams]);
  return getLeaderboard(serverId, single(query.period), single(query.page));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ server }, t] = await Promise.all([load(props), getTranslations('leaderboard')]);
  return {
    ...(await pageMetadata({
      title: t('title', { server: server.name }),
      description: t('about', { server: server.name }),
      path: leaderboardPath(server.id),
    })),
    // It has people's names, which aren't for search engines
    robots: { index: false, follow: false },
  };
}

export default async function Page(props: Props) {
  const board = await load(props);
  const t = await getTranslations();
  const { server, entries } = board;
  // Only with someone on each step
  const podium = board.page === 1 && entries.length >= PODIUM ? entries.slice(0, PODIUM) : [];
  const rows = entries.slice(podium.length);

  return (
    <div className='relative isolate'>
      <div className='absolute inset-x-0 -top-14 -z-10 h-112'>
        <Landscape />
      </div>
      <div className='shell max-w-4xl py-14 sm:py-20'>
        <header className='flex items-center gap-4 sm:gap-5'>
          <ServerIcon name={server.name} icon={server.icon} className='size-16 rounded-2xl text-xl shadow-lg sm:size-20' />
          <div className='min-w-0'>
            <h1 className='font-heading text-3xl leading-tight font-black tracking-tight wrap-break-word sm:text-5xl'>{server.name}</h1>
            <p className='mt-1 text-lg text-foreground/75'>{t('leaderboard.heading')}</p>
          </div>
        </header>

        <div className='mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3'>
          <Periods board={board} />
          <Reset board={board} />
        </div>

        {board.total === 0 ? (
          <div className='mt-6 flex flex-col items-center rounded-2xl border bg-card px-6 pt-12 text-center shadow-lg shadow-primary/5 dark:shadow-black/20'>
            <h2 className='font-heading text-2xl font-extrabold'>{t('leaderboard.empty.title')}</h2>
            <p className='mt-2 mb-10 text-pretty text-muted-foreground'>{t('leaderboard.empty.text')}</p>
            <PeekingMascot />
          </div>
        ) : (
          <>
            {podium.length > 0 && <Podium entries={podium} viewerRank={board.viewer?.rank} />}
            <section
              aria-label={t('leaderboard.heading')}
              className='mt-6 overflow-hidden rounded-2xl border bg-card shadow-lg shadow-primary/5 dark:shadow-black/20'
            >
              <Viewer board={board} />
              {rows.length > 0 && (
                <ol start={rows[0].rank} className='divide-y'>
                  {rows.map((entry) => (
                    <Row key={entry.rank} entry={entry} isViewer={entry.rank === board.viewer?.rank} />
                  ))}
                </ol>
              )}
            </section>
            <Pages board={board} />
          </>
        )}
      </div>
    </div>
  );
}

/** Links to the leaderboards of all time, this week and this month, looking like tabs. */
async function Periods({ board }: { board: PublicLeaderboardAnswer }) {
  const t = await getTranslations('leaderboard.periods');
  return (
    <nav aria-label={t('label')} className='inline-flex rounded-lg border bg-card p-1 text-sm font-medium'>
      {PERIODS.map((period) => (
        <Link
          key={period}
          href={leaderboardHref(board.server.id, { period })}
          scroll={false}
          prefetch={false}
          aria-current={period === board.period ? 'page' : undefined}
          className={cn(
            'rounded-md px-3 py-1.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
            period === board.period ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t(period)}
        </Link>
      ))}
    </nav>
  );
}

/** When the leaderboard starts over, if it does. */
async function Reset({ board }: { board: PublicLeaderboardAnswer }) {
  const t = await getTranslations('leaderboard');
  const format = await getFormatter();
  return (
    <p className='text-sm text-foreground/75'>
      {board.resetsAt === null ? t('people', { count: board.total }) : t('resets', { time: format.relativeTime(new Date(board.resetsAt)) })}
    </p>
  );
}

/** Where whoever is looking is, or how they find out. */
async function Viewer({ board }: { board: PublicLeaderboardAnswer }) {
  const t = await getTranslations('leaderboard.viewer');
  const format = await getFormatter();
  const { viewer, server, period } = board;
  const session = await getSession();
  const link = 'shrink-0 font-medium text-primary underline-offset-4 hover:underline dark:text-foreground';
  return (
    <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b bg-muted/40 px-4 py-3 text-sm last:border-b-0 sm:px-5'>
      {viewer ? (
        <>
          <p>
            {t.rich('place', { rank: format.number(viewer.rank), strong: (text) => <strong>{text}</strong> })}
            {viewer.isHidden && <span className='text-muted-foreground'> {t('hidden')}</span>}
          </p>
          {viewer.page !== board.page && (
            <Link href={leaderboardHref(server.id, { period, page: viewer.page })} prefetch={false} className={link}>
              {t('show')}
            </Link>
          )}
        </>
      ) : (
        <>
          <p className='text-muted-foreground'>{t(session ? 'notOnIt' : 'loggedOut')}</p>
          {!session && (
            <a href={`/api/auth/login?${new URLSearchParams({ returnTo: leaderboardHref(server.id, { period }) })}`} className={link}>
              {t('logIn')}
            </a>
          )}
        </>
      )}
    </div>
  );
}

async function Pages({ board }: { board: PublicLeaderboardAnswer }) {
  const t = await getTranslations('leaderboard.pages');
  const { server, period, page, pages } = board;
  if (pages === 1) return null;
  const step = (target: number, label: string, icon: React.ReactNode, isAfter: boolean) => {
    const content = isAfter ? [label, icon] : [icon, label];
    // Kept in its place at the first and last page, so the other one doesn't move
    return target < 1 || target > pages ? (
      <Button variant='outline' disabled>
        {content}
      </Button>
    ) : (
      <Button asChild variant='outline'>
        <Link href={leaderboardHref(server.id, { period, page: target })} prefetch={false}>
          {content}
        </Link>
      </Button>
    );
  };
  return (
    <nav aria-label={t('label')} className='mt-6 flex items-center justify-between gap-3'>
      {step(page - 1, t('previous'), <ChevronLeft key='icon' />, false)}
      <p className='text-sm text-muted-foreground tabular-nums'>{t('current', { page, pages })}</p>
      {step(page + 1, t('next'), <ChevronRight key='icon' />, true)}
    </nav>
  );
}
