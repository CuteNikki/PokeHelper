import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CustomMessagePage } from '@/components/custom-messages/message-page';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { fetchCustomMessage } from '@/lib/bot';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.custom-messages.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/custom-messages/[messageId]'>) {
  const { serverId, messageId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, message] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchCustomMessage(user.id, serverId, messageId))]);
  return (
    <>
      <DiscordFonts />
      <CustomMessagePage key={message.id} server={server} bot={bot} message={message} />
    </>
  );
}
