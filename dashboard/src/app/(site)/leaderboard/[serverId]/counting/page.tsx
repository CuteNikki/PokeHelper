import type { PublicCountingAnswer } from 'bot/api';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { cache } from 'react';

import { Standings } from '@/components/leaderboard/entries';
import { Empty, Pages, ServerHeading, Stage, Viewer } from '@/components/leaderboard/parts';
import { fetchCounting } from '@/lib/bot';
import { countingHref, countingPath, GLOBAL_PATH, single } from '@/lib/leaderboard';
import { pageMetadata } from '@/lib/metadata';
import { orNotFound } from '@/lib/servers';
import { getSession } from '@/lib/session';

type Props = PageProps<'/leaderboard/[serverId]/counting'>;

/** Asked once for the page and its title. */
const getCounting = cache(async (serverId: string, page: string | null) => {
  const session = await getSession();
  return orNotFound(fetchCounting(serverId, page, session?.user.id ?? null));
});

async function load({ params, searchParams }: Props) {
  const [{ serverId }, query] = await Promise.all([params, searchParams]);
  return getCounting(serverId, single(query.page));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ server }, t] = await Promise.all([load(props), getTranslations('leaderboard.counting')]);
  return {
    ...(await pageMetadata({ title: t('title', { server: server.name }), description: t('about', { server: server.name }), path: countingPath(server.id) })),
    // It has people's names, which aren't for search engines
    robots: { index: false, follow: false },
  };
}

export default async function Page(props: Props) {
  const { server, boards, game, page, pages, total, viewer, entries } = await load(props);
  const t = await getTranslations('leaderboard');
  const format = await getFormatter();
  const hrefOf = (target: number) => countingHref(server.id, target);

  return (
    <Stage>
      <ServerHeading server={server} boards={boards} board='counting' />
      <Game game={game} />
      {total === 0 ? (
        <Empty title={t('empty.title')} text={t('counting.empty')} />
      ) : (
        <>
          <h2 className='mt-10 font-heading text-2xl font-extrabold'>{t('counting.counters')}</h2>
          <Standings
            label={t('counting.counters')}
            standings={entries.map(({ rank, person, counted, accuracy }) => ({
              rank,
              who: person,
              value: format.number(counted),
              detail: t('counting.accuracy', { percent: format.number(accuracy) }),
              isViewer: rank === viewer?.rank,
            }))}
          >
            <Viewer viewer={viewer} page={page} hrefOf={hrefOf} />
          </Standings>
          <Pages page={page} pages={pages} hrefOf={hrefOf} />
        </>
      )}
    </Stage>
  );
}

/** How the server's game is going. */
async function Game({ game }: { game: PublicCountingAnswer['game'] }) {
  const t = await getTranslations('leaderboard.counting');
  const format = await getFormatter();
  const facts = [
    {
      label: t('highest'),
      value: format.number(game.highest),
      note: game.highestAt !== null && format.dateTime(new Date(game.highestAt), { dateStyle: 'medium' }),
    },
    {
      label: t('current'),
      value: format.number(game.current),
      note: game.lives ? t('livesLeft', game.lives) : t('noLives'),
    },
    { label: t('counted'), value: format.number(game.counted), note: t('runs', { count: game.runs }) },
    {
      label: t('globalRank'),
      value: game.globalRank === null ? '-' : `#${format.number(game.globalRank)}`,
      note: (
        <Link href={GLOBAL_PATH} prefetch={false} className='underline underline-offset-4 hover:text-foreground'>
          {t('allServers')}
        </Link>
      ),
    },
  ];
  return (
    <dl className='mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4'>
      {facts.map(({ label, value, note }) => (
        <div key={label} className='min-w-0 rounded-2xl border bg-card p-4 shadow-lg shadow-primary/5 dark:shadow-black/20'>
          <dt className='text-sm text-muted-foreground'>{label}</dt>
          <dd className='mt-1 font-heading text-2xl font-black tabular-nums sm:text-3xl'>{value}</dd>
          <dd className='mt-1 text-xs text-muted-foreground'>{note}</dd>
        </div>
      ))}
    </dl>
  );
}
