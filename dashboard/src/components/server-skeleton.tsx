import { AppSidebarSkeleton } from '@/components/app-sidebar';
import { OverviewSkeleton, WelcomeSkeleton } from '@/components/dashboard-skeletons';
import { ByPage } from '@/components/by-page';
import { LevelingSkeleton } from '@/components/leveling-page';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';

/** A server's page before its sidebar is there, with the coming page's own skeleton. */
export function ServerSkeleton() {
  return (
    <SidebarProvider>
      <AppSidebarSkeleton />
      <SidebarInset className='min-w-0'>
        <ByPage pages={{ welcome: <WelcomeSkeleton />, leveling: <LevelingSkeleton /> }} fallback={<OverviewSkeleton />} />
      </SidebarInset>
    </SidebarProvider>
  );
}
