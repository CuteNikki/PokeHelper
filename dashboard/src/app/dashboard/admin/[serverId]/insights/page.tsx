import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AdminInsightsPage } from '@/components/admin/insights-page';
import { fetchAdminServer, fetchAnyInsights } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('insights'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/admin/[serverId]/insights'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, insights] = await Promise.all([orNotFound(fetchAdminServer(user.id, serverId)), orNotFound(fetchAnyInsights(user.id, serverId, 'week'))]);
  return <AdminInsightsPage key={server.id} server={server} insights={insights} />;
}
