import { SidebarTrigger } from '@/components/ui/sidebar';

/** The top of a server's page, which stays there while scrolling. */
export function PageHeader({ title }: { title: string }) {
  return (
    <header className='sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background px-4'>
      <SidebarTrigger />
      <h1 className='font-medium'>{title}</h1>
    </header>
  );
}
