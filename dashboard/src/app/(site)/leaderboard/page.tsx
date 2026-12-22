import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';

import { type Standing, Standings } from '@/components/leaderboard/entries';
import { Controls, Empty, GlobalStage, Join, Pages } from '@/components/leaderboard/parts';
import { Tabs } from '@/components/leaderboard/tabs';
import { fetchGlobalLeaderboard } from '@/lib/bot';
import { addressOf, countingPath, GLOBAL_BOARDS, GLOBAL_PATH, globalHref, single } from '@/lib/leaderboard';
import { pageMetadata } from '@/lib/metadata';
import { getSession } from '@/lib/session';

export async function generateMetadata({ searchParams }: PageProps<'/leaderboard'>): Promise<Metadata> {
  const [t, query] = await Promise.all([getTranslations('leaderboard.global'), searchParams]);
  const board = GLOBAL_BOARDS.find((entry) => entry === query.board) ?? GLOBAL_BOARDS[0];
  return {
    ...(await pageMetadata({ title: t('title'), description: t('about.highest'), now: t(`about.${board}`), path: GLOBAL_PATH, query: { board } })),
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
          {lives === null ? t('leaderboard.global.noLives') : t('leaderboard.global.lives', { count: lives })}
        </span>
      ),
      href: countingPath(addressOf(server)),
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
    <GlobalStage board='counting' about={t(`leaderboard.global.about.${board}`)}>
      <Controls className='justify-between gap-x-6 gap-y-3'>
        <Tabs
          isMinor
          label={t('leaderboard.global.label')}
          tabs={GLOBAL_BOARDS.map((entry) => ({ label: t(`leaderboard.global.boards.${entry}`), href: globalHref(entry), isOpen: entry === board }))}
        />
        <p className='text-sm text-foreground/75'>{t(`leaderboard.global.${board === 'members' ? 'people' : 'servers'}`, { count: total })}</p>
      </Controls>
      {total === 0 ? (
        <Empty key={`${board}-${page}`} title={t('leaderboard.empty.title')} text={t('leaderboard.global.empty')} />
      ) : (
        <Standings key={`${board}-${page}`} label={t('leaderboard.global.title')} standings={standings} />
      )}
      <Pages page={page} pages={pages} hrefOf={(target) => globalHref(board, target)} />
      <Join board='counting' />
    </GlobalStage>
  );
}
