import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SuggestionPage } from '@/components/suggestions/suggestion-page';
import { fetchSuggestion } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.suggestions.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/suggestions/[suggestionId]'>) {
  const { serverId, suggestionId } = await params;
  const { user } = await requireSession();
  const [server, suggestion] = await Promise.all([getServer(serverId), orNotFound(fetchSuggestion(user.id, serverId, suggestionId))]);
  return <SuggestionPage key={suggestion.id} server={server} suggestion={suggestion} />;
}
