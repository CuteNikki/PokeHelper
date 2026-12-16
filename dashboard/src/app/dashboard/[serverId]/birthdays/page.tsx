import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BirthdaysPage } from '@/components/birthdays-page';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { fetchBirthdays } from '@/lib/bot';
import { placeholderDescriptions } from '@/lib/placeholder-descriptions';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.birthdays.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/birthdays'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, birthdays, descriptions] = await Promise.all([
    getServer(serverId),
    getServerList(),
    orNotFound(fetchBirthdays(user.id, serverId)),
    placeholderDescriptions(),
  ]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return (
    <>
      <DiscordFonts />
      <BirthdaysPage key={server.id} server={server} bot={bot} birthdays={birthdays} descriptions={descriptions} />
    </>
  );
}
