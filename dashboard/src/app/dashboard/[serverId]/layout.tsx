import { AppSidebar } from '@/components/app-sidebar';
import { ServerArea } from '@/components/server-area';
import { SidebarProvider } from '@/components/ui/sidebar';
import { getServer, getServerList } from '@/lib/servers';
import { PRIVATE } from '@/lib/metadata';
import { requireSession } from '@/lib/session';

export const metadata = PRIVATE;

export default async function ServerLayout({ children, params }: LayoutProps<'/dashboard/[serverId]'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, list] = await Promise.all([getServer(serverId), getServerList()]);

  return (
    <SidebarProvider>
      <AppSidebar server={server} list={list} user={user} />
      <ServerArea>{children}</ServerArea>
    </SidebarProvider>
  );
}
