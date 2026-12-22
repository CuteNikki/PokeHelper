import type { PublicLeaderboardAnswer } from 'bot/api';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { Progress, Standings } from '@/components/leaderboard/entries';
import { Controls, Empty, Pages, ServerStage, Viewer } from '@/components/leaderboard/parts';
import { Tabs } from '@/components/leaderboard/tabs';
import { BotError, fetchCounting, fetchLeaderboard } from '@/lib/bot';
import { addressOf, countingPath, leaderboardHref, leaderboardPath, single } from '@/lib/leaderboard';
import { pageMetadata } from '@/lib/metadata';
import { orNotFound } from '@/lib/servers';
import { roundPeriodName } from '@/lib/rounds';
import { getSession } from '@/lib/session';

type Props = PageProps<'/leaderboard/[serverId]'>;

/** Asked once for the page and its title. The bot falls back to what there is when the address asks for something else. */
const getLeaderboard = cache(async (serverId: string, period: string | null, page: string | null) => {
  const session = await getSession();
  try {
    return await fetchLeaderboard(serverId, { period, page }, session?.user.id ?? null);
  } catch (error) {
    if (!(error instanceof BotError && error.code === 'notFound')) return orNotFound(Promise.reject(error));
  }
  // A server can have only its counting game here
  await orNotFound(fetchCounting(serverId, null, null));
  redirect(countingPath(serverId));
});

async function load({ params, searchParams }: Props) {
  const [{ serverId }, query] = await Promise.all([params, searchParams]);
  return getLeaderboard(serverId, single(query.period), single(query.page));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ server }, t, query] = await Promise.all([load(props), getTranslations('leaderboard'), props.searchParams]);
  return {
    ...(await pageMetadata({
      title: t('title', { server: server.name }),
      description: t('about', { server: server.name }),
      path: leaderboardPath(addressOf(server)),
      query: { period: single(query.period) },
    })),
    // It has people's names, which aren't for search engines
    robots: { index: false, follow: false },
  };
}

export default async function Page(props: Props) {
  const board = await load(props);
  const t = await getTranslations('leaderboard');
  const tRounds = await getTranslations('rounds');
  const format = await getFormatter();
  const { server, boards, rounds, round, page, pages, viewer, entries } = board;
  const period = rounds.find(({ id }) => id === round)?.key;
  const hrefOf = (target: number) => leaderboardHref(addressOf(server), { period, page: target });

  return (
    <ServerStage server={server} boards={boards} board='leveling'>
      <Controls className='justify-between gap-x-6 gap-y-3'>
        <Tabs
          isMinor={boards.length > 1}
          label={t('periods.label')}
          tabs={[
            { label: t('periods.allTime'), href: leaderboardHref(addressOf(server)), isOpen: round === null },
            ...rounds.map((entry) => ({
              label: roundPeriodName(entry, t, tRounds),
              href: leaderboardHref(addressOf(server), { period: entry.key }),
              isOpen: entry.id === round,
            })),
          ]}
        />
        <Reset board={board} />
      </Controls>
      {board.total === 0 ? (
        <Empty key={`${period}-${page}`} title={t('empty.title')} text={t('empty.text')} />
      ) : (
        <>
          <Standings
            key={`${period}-${page}`}
            label={t('boards.leveling')}
            standings={entries.map(({ rank, person, level, xp, progress }) => ({
              rank,
              who: person,
              value: t('level', { level }),
              detail: t('xp', { xp: format.number(xp) }),
              note: <Progress level={level} progress={progress} />,
              isViewer: rank === viewer?.rank,
            }))}
          >
            <Viewer viewer={viewer} page={page} hrefOf={hrefOf} />
          </Standings>
          <Pages page={page} pages={pages} hrefOf={hrefOf} />
        </>
      )}
    </ServerStage>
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
