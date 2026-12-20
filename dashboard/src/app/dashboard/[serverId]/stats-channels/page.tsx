import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { StatsChannelsPage } from '@/components/stats-channels-page';
import { fetchStats } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.stats-channels.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/stats-channels'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, stats] = await Promise.all([getServer(serverId), orNotFound(fetchStats(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <StatsChannelsPage key={server.id} server={server} stats={stats} />;
}
