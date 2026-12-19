import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SuggestionsPage } from '@/components/suggestions-page';
import { fetchSuggestionList, fetchSuggestions } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.suggestions.title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/suggestions'>) {
  const { serverId } = await params;
  // The overview links to the ones still waiting for an answer
  const status = (await searchParams).status === 'pending' ? 'pending' : null;
  const { user } = await requireSession();
  const [server, suggestions, list] = await Promise.all([
    getServer(serverId),
    orNotFound(fetchSuggestions(user.id, serverId)),
    orNotFound(fetchSuggestionList(user.id, serverId, { status, page: 1 })),
  ]);
  // A new page for every server and filter, so nothing that's changed or open stays from the last one
  return <SuggestionsPage key={`${server.id}-${status}`} server={server} suggestions={suggestions} list={list} />;
}
