import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';

import { Trophy } from 'lucide-react';
import Link from 'next/link';

import { FEATURE_GRID, FeatureCard } from '@/components/feature-card';
import { PageHeader } from '@/components/page-header';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { ServerIcon } from '@/components/server-icon';
import { PickedList } from '@/components/overview/picked-list';
import { Attention, Glance, LatestCases, LatestChanges } from '@/components/overview/sections';
import { fetchCaseList, fetchFeatures, fetchHistory, fetchInsights, fetchOverview } from '@/lib/bot';
import { orNotModerator } from '@/lib/cases';
import { order } from '@/lib/order';
import { countingPath, leaderboardPath } from '@/lib/leaderboard';
import { cardOf, FEATURE_GROUPS, NEW_SEARCH, QUICK_ACTIONS, serverPath } from '@/lib/pages';
import { Button } from '@/components/ui/button';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('dashboard');
  return { title: t('overview') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const t = await getTranslations();
  const [server, features, waiting, insights, cases, history] = await Promise.all([
    getServer(serverId),
    orNotFound(fetchFeatures(user.id, serverId)),
    orNotFound(fetchOverview(user.id, serverId)),
    orNotFound(fetchInsights(user.id, serverId, 'week')),
    // Only those who can moderate members see cases
    orNotModerator(orNotFound(fetchCaseList(user.id, serverId, { type: null, search: '', page: 1 }))),
    orNotFound(fetchHistory(user.id, serverId, { area: null, user: null, page: 1 })),
  ]);
  // The server's leaderboards on the website, once they're public
  const leaderboards = [
    { key: 'leveling' as const, path: leaderboardPath(serverId), isThere: features.leveling.hasLeaderboard },
    { key: 'counting' as const, path: countingPath(serverId), isThere: features.counting.hasLeaderboard },
  ].filter(({ isThere }) => isThere);

  return (
    <>
      <PageHeader title={t('dashboard.overview')} />
      <div className='mx-auto w-full max-w-5xl p-4 md:py-8'>
        <div className='canvas relative isolate flex reveal-load items-center gap-5 rounded-3xl border p-6 sm:min-h-44 sm:p-8 sm:pr-48'>
          <Landscape banner />
          <ServerIcon name={server.name} icon={server.icon} className='size-16 rounded-2xl text-xl sm:size-20' />
          <div className='min-w-0'>
            <h2 className='truncate font-heading text-2xl leading-tight font-black tracking-tight sm:text-4xl'>{server.name}</h2>
            {/* Always two lines high on phones, where it mostly takes two */}
            <p className='mt-1 text-foreground/75 max-sm:min-h-12'>
              {[
                t('common.members', { count: server.members }),
                t('common.channels', { count: server.channels.length }),
                t('common.roles', { count: server.roles.length }),
              ].join(', ')}
            </p>
          </div>
          <PeekingMascot className='absolute right-10 bottom-0 max-sm:hidden' />
        </div>
        <div className='mt-4 flex reveal-load flex-wrap gap-2'>
          {QUICK_ACTIONS.map(({ key, icon: Icon, path }) => (
            <Button key={key} variant='outline' size='sm' asChild>
              <Link href={`${serverPath(serverId, path)}?${NEW_SEARCH}`} prefetch={false}>
                <Icon />
                {t(`overview.quick.${key}`)}
              </Link>
            </Button>
          ))}
          {leaderboards.map(({ key, path }) => (
            <Button key={key} variant='outline' size='sm' asChild>
              <Link href={path} prefetch={false}>
                <Trophy />
                {t(`dashboard.leaderboards.${key}`)}
              </Link>
            </Button>
          ))}
        </div>
        <div className='mt-6 grid reveal-load grid-cols-1 gap-6' style={order(1)}>
          <PickedList serverId={serverId} features={features} />
          <Attention server={server} waiting={waiting} features={features} />
          <Glance server={server} insights={insights} />
          <div className={cases ? 'grid grid-cols-1 gap-6 lg:grid-cols-2' : 'grid grid-cols-1'}>
            {cases && <LatestCases server={server} list={cases} />}
            <LatestChanges server={server} history={history} />
          </div>
        </div>
        {FEATURE_GROUPS.map((group, index) => (
          <section key={group.label} className='@container mt-10 reveal-load' style={order(index + 2)}>
            <h3 className='font-heading text-2xl font-extrabold'>{t(`docs.groups.${group.label}`)}</h3>
            <ul className={FEATURE_GRID}>
              {group.pages.map((page) => (
                <li key={cardOf(page)}>
                  <FeatureCard serverId={serverId} page={page} state={features[cardOf(page)]} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
