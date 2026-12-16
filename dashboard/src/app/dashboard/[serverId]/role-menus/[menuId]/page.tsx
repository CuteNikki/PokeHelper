import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RoleMenuPage } from '@/components/role-menus/menu-page';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { fetchRoleMenu } from '@/lib/bot';
import { getServer, getServerList, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.role-menus.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/role-menus/[menuId]'>) {
  const { serverId, menuId } = await params;
  const { user } = await requireSession();
  const [server, { bot }, menu] = await Promise.all([getServer(serverId), getServerList(), orNotFound(fetchRoleMenu(user.id, serverId, menuId))]);
  return (
    <>
      <DiscordFonts />
      <RoleMenuPage key={menu.id} server={server} bot={bot} menu={menu} />
    </>
  );
}
