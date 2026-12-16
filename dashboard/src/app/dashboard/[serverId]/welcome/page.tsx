import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { DiscordFonts } from '@/components/site/discord-fonts';
import { WelcomePage } from '@/components/welcome-page';
import { fetchWelcome } from '@/lib/bot';
import { referenceIn } from '@/lib/reference';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.welcome.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/welcome'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, welcome] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchWelcome(user.id, serverId))]);
  const reference = referenceIn(await getLocale());
  const t = await getTranslations('editor.text');
  const descriptions = {
    // The bot's own words for its placeholders, by their names without braces
    placeholders: Object.fromEntries(reference.placeholders.map(({ label, description }) => [label.slice(1, -1), description])),
    styles: { ...Object.fromEntries(reference.dateStyles.map(({ label, description }) => [label, description])), ordinal: t('ordinal') },
  };
  // A new page for every server, so nothing that's open or selected stays from the last one
  return (
    <>
      <DiscordFonts />
      <WelcomePage key={server.id} server={server} bot={bot} welcome={welcome} descriptions={descriptions} />
    </>
  );
}
