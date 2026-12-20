import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DiscordFonts } from '@/components/site/discord-fonts';
import { TagPage } from '@/components/tags/tag-page';
import { fetchTag } from '@/lib/bot';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.tags.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/tags/[tagId]'>) {
  const { serverId, tagId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, tag] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchTag(user.id, serverId, tagId))]);
  return (
    <>
      <DiscordFonts />
      <TagPage key={tag.id} server={server} bot={bot} tag={tag} />
    </>
  );
}
