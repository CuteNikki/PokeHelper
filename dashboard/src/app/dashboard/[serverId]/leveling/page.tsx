import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { LevelingPage } from '@/components/leveling-page';
import { fetchLeveling } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.leveling.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/leveling'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, leveling] = await Promise.all([getServer(serverId), orNotFound(fetchLeveling(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <LevelingPage key={server.id} server={server} leveling={leveling} />;
}
