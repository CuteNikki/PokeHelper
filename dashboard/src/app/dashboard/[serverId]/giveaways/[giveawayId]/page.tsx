import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { GiveawayPage } from '@/components/giveaways/giveaway-page';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { fetchGiveaway } from '@/lib/bot';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.giveaways.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/giveaways/[giveawayId]'>) {
  const { serverId, giveawayId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, giveaway] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchGiveaway(user.id, serverId, giveawayId))]);
  return (
    <>
      <DiscordFonts />
      <GiveawayPage key={giveaway.id} server={server} bot={bot} giveaway={giveaway} />
    </>
  );
}
