import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DiscordFonts } from '@/components/site/discord-fonts';
import { SocialAlertPage } from '@/components/social-alerts/alert-page';
import { fetchSocialAlert } from '@/lib/bot';
import { placeholderDescriptions } from '@/lib/placeholder-descriptions';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.social-alerts.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/social-alerts/[alertId]'>) {
  const { serverId, alertId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, alert, descriptions] = await Promise.all([
    getServer(serverId),
    getServerList(),
    orNotFound(fetchSocialAlert(user.id, serverId, alertId)),
    placeholderDescriptions(),
  ]);
  return (
    <>
      <DiscordFonts />
      <SocialAlertPage key={alert.id} server={server} bot={bot} alert={alert} descriptions={descriptions} />
    </>
  );
}
