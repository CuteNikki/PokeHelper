import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DiscordFonts } from '@/components/site/discord-fonts';
import { WelcomePage } from '@/components/welcome-page';
import { fetchWelcome } from '@/lib/bot';
import { placeholderDescriptions } from '@/lib/placeholder-descriptions';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('welcomePage.titles.welcome') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/welcome'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, welcome, descriptions] = await Promise.all([
    getServer(serverId),
    getServerList(),
    orNotFound(fetchWelcome(user.id, serverId)),
    placeholderDescriptions(),
  ]);
  // A new page for every server, so nothing that's open or selected stays from the last one
  return (
    <>
      <DiscordFonts />
      <WelcomePage key={server.id} server={server} bot={bot} welcome={welcome} descriptions={descriptions} kind='welcome' />
    </>
  );
}
