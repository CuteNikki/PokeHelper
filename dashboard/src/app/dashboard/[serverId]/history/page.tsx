import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { HistoryPage } from '@/components/history/history-page';
import { fetchHistory } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('historyPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/history'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, history] = await Promise.all([getServer(serverId), orNotFound(fetchHistory(user.id, serverId, { area: null, user: null, page: 1 }))]);
  // A new page for every server, so the filters don't stay from the last one
  return <HistoryPage key={server.id} server={server} loaded={history} />;
}
