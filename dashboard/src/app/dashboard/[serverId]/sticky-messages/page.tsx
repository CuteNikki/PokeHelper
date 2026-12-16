import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DiscordFonts } from '@/components/site/discord-fonts';
import { StickyPage } from '@/components/sticky-page';
import { fetchStickies } from '@/lib/bot';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.sticky-messages.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/sticky-messages'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, stickies] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchStickies(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return (
    <>
      <DiscordFonts />
      <StickyPage key={server.id} server={server} bot={bot} stickies={stickies} />
    </>
  );
}
