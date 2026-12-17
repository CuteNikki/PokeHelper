import { AppSidebar } from '@/components/app-sidebar';
import { ServerArea } from '@/components/server-area';
import { SidebarProvider } from '@/components/ui/sidebar';
import { PRIVATE } from '@/lib/metadata';
import { getServerList } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export const metadata = PRIVATE;

/** Their own settings, which aren't tied to a server, in the same sidebar as a server's. */
export default async function MeLayout({ children }: LayoutProps<'/dashboard/me'>) {
  const { user } = await requireSession();
  const list = await getServerList();
  return (
    <SidebarProvider>
      <AppSidebar server={null} list={list} user={user} />
      <ServerArea>{children}</ServerArea>
    </SidebarProvider>
  );
}
