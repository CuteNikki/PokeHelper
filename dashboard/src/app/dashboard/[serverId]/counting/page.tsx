import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CountingPage } from '@/components/counting-page';
import { fetchCountingSettings } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.counting.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/counting'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, counting] = await Promise.all([getServer(serverId), orNotFound(fetchCountingSettings(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <CountingPage key={server.id} server={server} counting={counting} />;
}
