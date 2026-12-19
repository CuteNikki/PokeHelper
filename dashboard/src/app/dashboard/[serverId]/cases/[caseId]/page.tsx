import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CasePage } from '@/components/cases/case-page';
import { NotModerator } from '@/components/cases/shared';
import { fetchCase } from '@/lib/bot';
import { orNotModerator } from '@/lib/cases';
import { serverPath } from '@/lib/pages';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('casesPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/cases/[caseId]'>) {
  const { serverId, caseId } = await params;
  const { user } = await requireSession();
  const [server, modCase] = await Promise.all([getServer(serverId), orNotFound(orNotModerator(fetchCase(user.id, serverId, caseId)))]);
  if (!modCase) return <NotModerator back={{ href: serverPath(serverId, 'cases'), label: (await getTranslations('casesPage'))('item.back') }} />;
  return <CasePage key={modCase.id} server={server} modCase={modCase} />;
}
