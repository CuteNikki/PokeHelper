import { notFound } from 'next/navigation';

import { AppSidebar } from '@/components/app-sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { findServer } from '@/lib/sample';

export default async function ServerLayout({ children, params }: LayoutProps<'/[serverId]'>) {
  const server = findServer((await params).serverId);
  if (!server) notFound();

  return (
    <SidebarProvider>
      <AppSidebar server={server} />
      <SidebarInset className='min-w-0'>{children}</SidebarInset>
    </SidebarProvider>
  );
}
