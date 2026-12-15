import type { Metadata } from 'next';

import { WelcomePage } from '@/components/welcome-page';
import { fetchWelcome } from '@/lib/bot';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Welcome and leave' };

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/welcome'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, welcome] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchWelcome(user.id, serverId))]);
  // A new page for every server, so nothing that's open or selected stays from the last one
  return <WelcomePage key={server.id} server={server} bot={bot} welcome={welcome} />;
}
