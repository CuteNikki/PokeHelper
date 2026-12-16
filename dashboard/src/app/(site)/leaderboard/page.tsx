import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { type Standing, Standings } from '@/components/leaderboard/entries';
import { Empty, Pages, Stage, Tabs } from '@/components/leaderboard/parts';
import { fetchGlobalLeaderboard } from '@/lib/bot';
import { guidePath } from '@/lib/docs';
import { countingPath, GLOBAL_BOARDS, GLOBAL_PATH, globalHref, single } from '@/lib/leaderboard';
import { pageMetadata } from '@/lib/metadata';
import { getSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages.leaderboard');
  return {
    ...(await pageMetadata({ title: t('title'), description: t('about'), path: GLOBAL_PATH })),
    // It has people's and servers' names, which aren't for search engines
    robots: { index: false, follow: false },
  };
}

export default async function Page({ searchParams }: PageProps<'/leaderboard'>) {
  const [query, session, t, format] = await Promise.all([searchParams, getSession(), getTranslations(), getFormatter()]);
  const { board, page, pages, total, servers, members } = await fetchGlobalLeaderboard(
    { board: single(query.board), page: single(query.page) },
    session?.user.id ?? null,
  );
  const standings: Standing[] = [
    ...servers.map(({ rank, value, at, lives, server }) => ({
      rank,
      who: server,
      value: format.number(value),
      detail: at === null ? t('leaderboard.global.numbers') : format.dateTime(new Date(at), { dateStyle: 'medium' }),
      // Where wrong numbers don't end a run, it's a lot easier to get far
      note: (
        <span className='text-xs text-muted-foreground'>
          {lives === null ? t('leaderboard.counting.noLives') : t('leaderboard.global.lives', { count: lives })}
        </span>
      ),
      href: countingPath(server.id),
    })),
    ...members.map(({ rank, counted, accuracy, person, isViewer }) => ({
      rank,
      who: person,
      value: format.number(counted),
      detail: t('leaderboard.counting.accuracy', { percent: format.number(accuracy) }),
      isViewer,
    })),
  ];

  return (
    <Stage>
      <h1 className='font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t('pages.leaderboard.title')}</h1>
      <p className='mt-2 max-w-xl text-lg text-pretty text-foreground/75'>{t(`leaderboard.global.about.${board}`)}</p>
      <div className='mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3'>
        <Tabs
          label={t('leaderboard.global.label')}
          tabs={GLOBAL_BOARDS.map((entry) => ({ label: t(`leaderboard.global.boards.${entry}`), href: globalHref(entry), isOpen: entry === board }))}
        />
        <p className='text-sm text-foreground/75'>{t(`leaderboard.global.${board === 'members' ? 'people' : 'servers'}`, { count: total })}</p>
      </div>
      {total === 0 ? (
        <Empty title={t('leaderboard.empty.title')} text={t('leaderboard.global.empty')} />
      ) : (
        <Standings label={t('pages.leaderboard.title')} standings={standings} />
      )}
      <Pages page={page} pages={pages} hrefOf={(target) => globalHref(board, target)} />
      <p className='mt-8 text-center text-sm text-pretty text-muted-foreground'>
        {t.rich('leaderboard.global.join', {
          link: (text) => (
            <Link href={guidePath('counting')} className='font-medium text-foreground underline underline-offset-4'>
              {text}
            </Link>
          ),
        })}
      </p>
    </Stage>
  );
}
