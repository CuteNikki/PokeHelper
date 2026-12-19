import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CaseListPage } from '@/components/cases/list';
import { NotModerator } from '@/components/cases/shared';
import { fetchCaseList } from '@/lib/bot';
import { orNotModerator } from '@/lib/cases';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('casesPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/cases'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, list] = await Promise.all([
    getServer(serverId),
    orNotFound(orNotModerator(fetchCaseList(user.id, serverId, { type: null, search: '', page: 1 }))),
  ]);
  if (!list) return <NotModerator />;
  // A new page for every server, so the filter and search don't stay from the last one
  return <CaseListPage key={server.id} server={server} list={list} />;
}
