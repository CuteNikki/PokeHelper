import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SocialAlertsPage } from '@/components/social-alerts/list-page';
import { fetchSocialAlerts } from '@/lib/bot';
import { NEW_SEARCH } from '@/lib/pages';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.social-alerts.title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/social-alerts'>) {
  const { serverId } = await params;
  const startNew = NEW_SEARCH in (await searchParams);
  const { user } = await requireSession();
  const [server, alerts] = await Promise.all([getServer(serverId), orNotFound(fetchSocialAlerts(user.id, serverId))]);
  return <SocialAlertsPage key={server.id} server={server} alerts={alerts} startNew={startNew} />;
}
