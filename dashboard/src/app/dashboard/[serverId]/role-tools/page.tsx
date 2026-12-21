import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RoleToolsPage } from '@/components/role-tools-page';
import { fetchRoleTools } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.role-tools.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/role-tools'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, tools] = await Promise.all([getServer(serverId), orNotFound(fetchRoleTools(user.id, serverId))]);
  // A new page for every server, so nothing that's picked stays from the last one
  return <RoleToolsPage key={server.id} server={server} tools={tools} />;
}
