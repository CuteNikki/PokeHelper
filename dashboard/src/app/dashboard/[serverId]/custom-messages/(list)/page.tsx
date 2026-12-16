import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CustomMessagesPage } from '@/components/custom-messages/list-page';
import { fetchCustomMessages } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.custom-messages.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/custom-messages'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, customMessages] = await Promise.all([getServer(serverId), orNotFound(fetchCustomMessages(user.id, serverId))]);
  return <CustomMessagesPage server={server} customMessages={customMessages} />;
}
