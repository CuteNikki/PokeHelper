import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RoundsPage } from '@/components/rounds/list-page';
import { fetchRounds } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('roundsPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/leveling/rounds'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, rounds] = await Promise.all([getServer(serverId), orNotFound(fetchRounds(user.id, serverId))]);
  return <RoundsPage server={server} rounds={rounds} />;
}
