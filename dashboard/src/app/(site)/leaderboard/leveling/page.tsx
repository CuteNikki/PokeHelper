import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';

import { type Standing, Standings } from '@/components/leaderboard/entries';
import { Controls, Empty, GlobalStage, Join, Pages } from '@/components/leaderboard/parts';
import { Tabs } from '@/components/leaderboard/tabs';
import { fetchGlobalLeveling } from '@/lib/bot';
import { addressOf, GLOBAL_LEVELING_PATH, globalLevelingHref, leaderboardPath, LEVELING_BOARDS, PERIODS, single } from '@/lib/leaderboard';
import { pageMetadata } from '@/lib/metadata';
import { getSession } from '@/lib/session';

export async function generateMetadata({ searchParams }: PageProps<'/leaderboard/leveling'>): Promise<Metadata> {
  const [t, query] = await Promise.all([getTranslations('leaderboard.globalLeveling'), searchParams]);
  const board = LEVELING_BOARDS.find((entry) => entry === query.board) ?? LEVELING_BOARDS[0];
  return {
    ...(await pageMetadata({
      title: t('title'),
      description: t('about.servers'),
      now: t(`about.${board}`),
      path: GLOBAL_LEVELING_PATH,
      query: { board, period: single(query.period) },
    })),
    // It has people's and servers' names, which aren't for search engines
    robots: { index: false, follow: false },
  };
}

export default async function Page({ searchParams }: PageProps<'/leaderboard/leveling'>) {
  const [query, session, t, format] = await Promise.all([searchParams, getSession(), getTranslations('leaderboard'), getFormatter()]);
  const { board, period, resetsAt, page, pages, total, servers, members } = await fetchGlobalLeveling(
    { board: single(query.board), period: single(query.period), page: single(query.page) },
    session?.user.id ?? null,
  );
  const standings: Standing[] = [
    ...servers.map(({ rank, xp, people, server }) => ({
      rank,
      who: server,
      value: t('xp', { xp: format.number(xp) }),
      detail: t('global.people', { count: people }),
      href: leaderboardPath(addressOf(server)),
    })),
    ...members.map(({ rank, xp, servers: on, person, isViewer }) => ({
      rank,
      who: person,
      value: t('xp', { xp: format.number(xp) }),
      detail: t('global.servers', { count: on }),
      isViewer,
    })),
  ];

  return (
    <GlobalStage board='leveling' about={t(`globalLeveling.about.${board}`)}>
      <Controls className='gap-3'>
        <Tabs
          isMinor
          label={t('global.label')}
          tabs={LEVELING_BOARDS.map((entry) => ({
            label: t(`globalLeveling.boards.${entry}`),
            href: globalLevelingHref({ board: entry, period }),
            isOpen: entry === board,
          }))}
        />
        <Tabs
          isMinor
          label={t('periods.label')}
          tabs={PERIODS.map((entry) => ({ label: t(`periods.${entry}`), href: globalLevelingHref({ board, period: entry }), isOpen: entry === period }))}
        />
        <p className='text-sm text-foreground/75 sm:ml-auto'>
          {resetsAt === null
            ? t(`global.${board === 'members' ? 'people' : 'servers'}`, { count: total })
            : t('resets', { time: format.relativeTime(new Date(resetsAt)) })}
        </p>
      </Controls>
      {total === 0 ? (
        <Empty key={`${board}-${period}-${page}`} title={t('empty.title')} text={t('globalLeveling.empty')} />
      ) : (
        <Standings key={`${board}-${period}-${page}`} label={t('globalLeveling.title')} standings={standings} />
      )}
      <Pages page={page} pages={pages} hrefOf={(target) => globalLevelingHref({ board, period, page: target })} />
      <Join board='leveling'>{t('globalLeveling.fair')}</Join>
    </GlobalStage>
  );
}
