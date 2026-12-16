import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { StarboardPage } from '@/components/starboard-page';
import { fetchStarboard } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.starboard.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/starboard'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, starboard] = await Promise.all([getServer(serverId), orNotFound(fetchStarboard(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <StarboardPage key={server.id} server={server} starboard={starboard} />;
}
