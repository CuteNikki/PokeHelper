import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CustomMessagesPage } from '@/components/custom-messages/list-page';
import { fetchCustomMessages } from '@/lib/bot';
import { NEW_SEARCH } from '@/lib/pages';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.custom-messages.title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/custom-messages'>) {
  const { serverId } = await params;
  const startNew = NEW_SEARCH in (await searchParams);
  const { user } = await requireSession();
  const [server, customMessages] = await Promise.all([getServer(serverId), orNotFound(fetchCustomMessages(user.id, serverId))]);
  return <CustomMessagesPage server={server} customMessages={customMessages} startNew={startNew} />;
}
