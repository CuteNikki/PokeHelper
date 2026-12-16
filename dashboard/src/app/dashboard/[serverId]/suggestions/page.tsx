import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SuggestionsPage } from '@/components/suggestions-page';
import { fetchSuggestions } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.suggestions.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/suggestions'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, suggestions] = await Promise.all([getServer(serverId), orNotFound(fetchSuggestions(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <SuggestionsPage key={server.id} server={server} suggestions={suggestions} />;
}
