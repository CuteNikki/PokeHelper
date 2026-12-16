import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RoleMenusPage } from '@/components/role-menus/list-page';
import { fetchRoleMenus } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.role-menus.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/role-menus'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, roleMenus] = await Promise.all([getServer(serverId), orNotFound(fetchRoleMenus(user.id, serverId))]);
  return <RoleMenusPage key={server.id} server={server} roleMenus={roleMenus} />;
}
