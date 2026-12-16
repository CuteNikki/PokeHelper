import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DiscordFonts } from '@/components/site/discord-fonts';
import { TicketPanelPage } from '@/components/tickets/panel-page';
import { fetchTicketPanel } from '@/lib/bot';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.tickets.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/tickets/[panelId]'>) {
  const { serverId, panelId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, panel] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchTicketPanel(user.id, serverId, panelId))]);
  return (
    <>
      <DiscordFonts />
      <TicketPanelPage key={panel.id} server={server} bot={bot} panel={panel} />
    </>
  );
}
