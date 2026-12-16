import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { TicketPanelsPage } from '@/components/tickets/list-page';
import { fetchTickets } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.tickets.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/tickets'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, tickets] = await Promise.all([getServer(serverId), orNotFound(fetchTickets(user.id, serverId))]);
  return <TicketPanelsPage key={server.id} server={server} tickets={tickets} />;
}
