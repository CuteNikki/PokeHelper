import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ModmailPage } from '@/components/modmail-page';
import { fetchModmail } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.modmail.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/modmail'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, modmail] = await Promise.all([getServer(serverId), orNotFound(fetchModmail(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <ModmailPage key={server.id} server={server} modmail={modmail} />;
}
