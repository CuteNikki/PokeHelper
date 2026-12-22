import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RoundPage } from '@/components/rounds/round-page';
import { fetchRound } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('roundsPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/leveling/rounds/[roundId]'>) {
  const { serverId, roundId } = await params;
  const { user } = await requireSession();
  const [server, round] = await Promise.all([getServer(serverId), orNotFound(fetchRound(user.id, serverId, roundId))]);
  return <RoundPage key={round.id} server={server} round={round} />;
}
