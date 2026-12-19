import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { InsightsPage } from '@/components/insights/insights-page';
import { fetchInsights } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('insights'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/insights'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, insights] = await Promise.all([getServer(serverId), orNotFound(fetchInsights(user.id, serverId, 'week'))]);
  // A new page for every server, so the range picked doesn't stay from the last one
  return <InsightsPage key={server.id} server={server} insights={insights} />;
}
