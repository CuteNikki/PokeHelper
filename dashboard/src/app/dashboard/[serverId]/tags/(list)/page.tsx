import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { TagsPage } from '@/components/tags/list-page';
import { fetchTags } from '@/lib/bot';
import { NEW_SEARCH } from '@/lib/pages';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.tags.title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/tags'>) {
  const { serverId } = await params;
  const startNew = NEW_SEARCH in (await searchParams);
  const { user } = await requireSession();
  const [server, tags] = await Promise.all([getServer(serverId), orNotFound(fetchTags(user.id, serverId))]);
  return <TagsPage server={server} tags={tags} startNew={startNew} />;
}
