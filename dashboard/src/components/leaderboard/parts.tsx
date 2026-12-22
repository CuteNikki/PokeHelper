import type { PublicBoard, PublicViewer, PublicServerSummary } from 'bot/api';
import { cn } from 'cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { ServerSearch } from '@/components/leaderboard/server-search';
import { Tabs } from '@/components/leaderboard/tabs';
import { Hero } from '@/components/scene/hero';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { guidePath } from '@/lib/docs';
import { addressOf, BOARD_PATHS, GLOBAL_LEVELING_PATH, GLOBAL_PATH } from '@/lib/leaderboard';
import { order } from '@/lib/order';
import { pageNumbers } from '@/lib/pagination';
import { getSession } from '@/lib/session';

/** Comes in when a leaderboard is opened, but not when going on to another one. */
const ENTER = 'reveal-load group-data-settled/entrance:animate-none';

const LINK = 'shrink-0 font-medium text-primary underline-offset-4 hover:underline dark:text-foreground';

const GLOBAL_PATHS: Record<PublicBoard, string> = { counting: GLOBAL_PATH, leveling: GLOBAL_LEVELING_PATH };

/**
 * A server's leaderboard, with the way to its other ones if there are any.
 * @param raised Whether what's under the heading starts with cards, which can be over the hills.
 */
export async function ServerStage({
  server,
  boards,
  board,
  raised = false,
  children,
}: {
  server: PublicServerSummary;
  boards: PublicBoard[];
  board: PublicBoard;
  raised?: boolean;
  children: React.ReactNode;
}) {
  const t = await getTranslations('leaderboard');
  return (
    <Hero
      className='max-w-4xl'
      raised={raised || boards.length > 1}
      heading={
        <>
          <div className={`${ENTER} mb-4 flex items-center justify-between gap-3`}>
            <Link
              href={GLOBAL_PATHS[board]}
              prefetch={false}
              className={`-ml-1 inline-flex items-center gap-1 rounded-md text-sm font-medium text-foreground/75 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring`}
            >
              <ChevronLeft className='size-4' />
              {t('allServers')}
            </Link>
            <ServerSearch board={board} />
          </div>
          <header style={order(1)} className={`${ENTER} flex items-center gap-4 sm:gap-5`}>
            <ServerIcon name={server.name} icon={server.icon} className='size-16 rounded-2xl text-xl shadow-lg sm:size-20' />
            <div className='min-w-0'>
              <h1 className='font-heading text-3xl leading-tight font-black tracking-tight wrap-break-word sm:text-5xl'>{server.name}</h1>
              <p className='mt-1 text-lg text-foreground/75'>{t(`boards.${board}`)}</p>
            </div>
          </header>
        </>
      }
    >
      {boards.length > 1 && (
        <div style={order(2)} className={`${ENTER} mb-3`}>
          <Tabs
            label={t('boards.label')}
            tabs={boards.map((entry) => ({ label: t(`boards.${entry}`), href: BOARD_PATHS[entry](addressOf(server)), isOpen: entry === board }))}
          />
        </div>
      )}
      {children}
    </Hero>
  );
}

const GLOBALS: PublicBoard[] = ['counting', 'leveling'];

/** A leaderboard across all servers, with the way to the other one. */
export async function GlobalStage({ board, about, children }: { board: PublicBoard; about: string; children: React.ReactNode }) {
  const t = await getTranslations();
  return (
    <Hero
      className='max-w-4xl'
      raised
      heading={
        <>
          <h1 className={`${ENTER} font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl`}>{t('pages.leaderboard.title')}</h1>
          <p style={order(1)} className={`${ENTER} mt-2 text-lg text-pretty text-foreground/75`}>
            {about}
          </p>
        </>
      }
    >
      <div style={order(2)} className={`${ENTER} mb-3 flex flex-wrap items-center justify-between gap-3`}>
        <Tabs
          label={t('leaderboard.boards.label')}
          tabs={GLOBALS.map((entry) => ({ label: t(`leaderboard.boards.${entry}`), href: GLOBAL_PATHS[entry], isOpen: entry === board }))}
        />
        <ServerSearch board={board} className='max-sm:w-full max-sm:justify-start sm:w-56 sm:justify-start' />
      </div>
      {children}
    </Hero>
  );
}

/** When what's under the places comes in: once those are there. */
const LAST = 7;

/** The row above the places, with what they can be sorted by. */
export function Controls({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div style={order(3)} className={cn(ENTER, 'flex flex-wrap items-center', className)}>
      {children}
    </div>
  );
}

/**
 * How a server gets on a leaderboard.
 * @param children What else there's to know about it.
 */
export async function Join({ board, children }: { board: PublicBoard; children?: React.ReactNode }) {
  const t = await getTranslations('leaderboard.join');
  return (
    <p style={order(LAST)} className={cn(ENTER, 'mt-8 text-center text-sm text-pretty text-muted-foreground')}>
      {children}{' '}
      {t.rich(board, {
        link: (text) => (
          <Link href={guidePath(board)} className='font-medium text-foreground underline underline-offset-4'>
            {text}
          </Link>
        ),
      })}
    </p>
  );
}

/** Where whoever is looking is, or how they find out. */
export async function Viewer({ viewer, page, hrefOf }: { viewer: PublicViewer; page: number; hrefOf: (page: number) => string }) {
  const t = await getTranslations('leaderboard.viewer');
  const format = await getFormatter();
  const session = await getSession();
  return (
    <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b bg-muted/40 px-4 py-3 text-sm last:border-b-0 sm:px-5'>
      {viewer ? (
        <>
          <p>
            {t.rich('place', { rank: format.number(viewer.rank), strong: (text) => <strong>{text}</strong> })}
            {viewer.isHidden && <span className='text-muted-foreground'> {t('hidden')}</span>}
          </p>
          {viewer.page !== page && (
            <Link href={hrefOf(viewer.page)} prefetch={false} className={LINK}>
              {t('show')}
            </Link>
          )}
        </>
      ) : (
        <>
          <p className='text-muted-foreground'>{t(session ? 'notOnIt' : 'loggedOut')}</p>
          {!session && (
            <a href={`/api/auth/login?${new URLSearchParams({ returnTo: hrefOf(1) })}`} className={LINK}>
              {t('logIn')}
            </a>
          )}
        </>
      )}
    </div>
  );
}

export async function Pages({ page, pages, hrefOf }: { page: number; pages: number; hrefOf: (page: number) => string }) {
  const [t, format] = await Promise.all([getTranslations('leaderboard.pages'), getFormatter()]);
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
        <Link href={hrefOf(target)} prefetch={false}>
          {content}
        </Link>
      </Button>
    );
  };
  return (
    <nav aria-label={t('label')} style={order(LAST)} className={cn(ENTER, 'mt-6 flex items-center justify-between gap-3')}>
      {step(page - 1, t('previous'), <ChevronLeft key='icon' />, false)}
      {/* Phones have no room for the numbers beside the buttons */}
      <p className='text-sm text-muted-foreground tabular-nums sm:hidden'>{t('current', { page: format.number(page), pages: format.number(pages) })}</p>
      <div className='flex items-center gap-1 max-sm:hidden'>
        {pageNumbers(page, pages).map((number, index) =>
          number === null ? (
            <span key={`gap-${index}`} aria-hidden className='w-6 text-center text-sm text-muted-foreground'>
              …
            </span>
          ) : (
            <Button key={number} asChild variant={number === page ? 'secondary' : 'ghost'} className='min-w-8 px-2 tabular-nums'>
              <Link href={hrefOf(number)} prefetch={false} aria-current={number === page ? 'page' : undefined}>
                {format.number(number)}
              </Link>
            </Button>
          ),
        )}
      </div>
      {step(page + 1, t('next'), <ChevronRight key='icon' />, true)}
    </nav>
  );
}

/** What's there before anyone is on a leaderboard. */
export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className='mt-6 flex reveal-place flex-col items-center rounded-2xl border bg-card px-6 pt-12 text-center shadow-lg shadow-primary/5 dark:shadow-black/20'>
      <h2 className='font-heading text-2xl font-extrabold'>{title}</h2>
      <p className='mt-2 mb-10 text-pretty text-muted-foreground'>{text}</p>
      <PeekingMascot />
    </div>
  );
}
