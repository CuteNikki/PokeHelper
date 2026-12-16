import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { DiscordFonts } from '@/components/site/discord-fonts';
import { TicketTypePage } from '@/components/tickets/type-page';
import { fetchTicketType } from '@/lib/bot';
import { placeholderDescriptions } from '@/lib/placeholder-descriptions';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.tickets.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/tickets/[panelId]/[typeId]'>) {
  const { serverId, panelId, typeId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, type, descriptions] = await Promise.all([
    getServer(serverId),
    getServerList(),
    orNotFound(fetchTicketType(user.id, serverId, typeId)),
    placeholderDescriptions(),
  ]);
  if (type.panel.id !== panelId) notFound();
  return (
    <>
      <DiscordFonts />
      <TicketTypePage key={type.id} server={server} bot={bot} type={type} descriptions={descriptions} />
    </>
  );
}
