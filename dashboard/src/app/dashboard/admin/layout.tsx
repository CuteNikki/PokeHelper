import { notFound } from 'next/navigation';

import { AppSidebar } from '@/components/app-sidebar';
import { ServerArea } from '@/components/server-area';
import { SidebarProvider } from '@/components/ui/sidebar';
import { PRIVATE } from '@/lib/metadata';
import { getServerList } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export const metadata = PRIVATE;

/** Every server the bot is on, which only its developers see. Everyone else finds nothing here, and the bot checks again on every request. */
export default async function AdminLayout({ children }: LayoutProps<'/dashboard/admin'>) {
  const { user } = await requireSession();
  const list = await getServerList();
  if (!list.isDeveloper) notFound();
  return (
    <SidebarProvider>
      <AppSidebar server={null} list={list} user={user} isAdmin />
      <ServerArea>{children}</ServerArea>
    </SidebarProvider>
  );
}
