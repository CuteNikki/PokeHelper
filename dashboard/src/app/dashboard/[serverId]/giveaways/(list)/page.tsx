import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { GiveawaysPage } from '@/components/giveaways/list-page';
import { fetchGiveaways } from '@/lib/bot';
import { NEW_SEARCH } from '@/lib/pages';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.giveaways.title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/giveaways'>) {
  const { serverId } = await params;
  const startNew = NEW_SEARCH in (await searchParams);
  const { user } = await requireSession();
  const [server, giveaways] = await Promise.all([getServer(serverId), orNotFound(fetchGiveaways(user.id, serverId))]);
  return <GiveawaysPage key={server.id} server={server} giveaways={giveaways} startNew={startNew} />;
}
