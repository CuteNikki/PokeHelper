import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { LevelingMessagesPage } from '@/components/leveling-messages-page';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { fetchLevelingMessages } from '@/lib/bot';
import { LEVEL_UP } from '@/lib/leveling';
import { placeholderDescriptions } from '@/lib/placeholder-descriptions';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('levelingMessagesPage.title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/leveling/messages'>) {
  const { serverId } = await params;
  const { message } = await searchParams;
  const { user } = await requireSession();
  const [server, { bot }, messages, descriptions] = await Promise.all([
    getServer(serverId),
    getServerList(),
    orNotFound(fetchLevelingMessages(user.id, serverId)),
    placeholderDescriptions(),
  ]);
  return (
    <>
      <DiscordFonts />
      <LevelingMessagesPage
        key={server.id}
        server={server}
        bot={bot}
        messages={messages}
        descriptions={descriptions}
        first={typeof message === 'string' && Object.hasOwn(messages.messages, message) ? message : LEVEL_UP}
      />
    </>
  );
}
