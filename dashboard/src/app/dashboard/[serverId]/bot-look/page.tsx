import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BotLookPage } from '@/components/bot-look-page';
import { fetchBotLook } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.bot-look.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/bot-look'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, look] = await Promise.all([getServer(serverId), orNotFound(fetchBotLook(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <BotLookPage key={server.id} server={server} look={look} />;
}
