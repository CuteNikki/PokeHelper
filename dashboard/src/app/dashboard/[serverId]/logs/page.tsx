import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { LogsPage } from '@/components/logs-page';
import { fetchLogs } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.logs.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/logs'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, logs] = await Promise.all([getServer(serverId), orNotFound(fetchLogs(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <LogsPage key={server.id} server={server} logs={logs} />;
}
