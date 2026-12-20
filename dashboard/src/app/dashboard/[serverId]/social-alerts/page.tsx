import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SocialAlertsPage } from '@/components/social-alerts-page';
import { fetchSocialAlerts } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.social-alerts.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/social-alerts'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, alerts] = await Promise.all([getServer(serverId), orNotFound(fetchSocialAlerts(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <SocialAlertsPage key={server.id} server={server} alerts={alerts} />;
}
