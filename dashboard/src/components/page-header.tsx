import { SidebarTrigger } from '@/components/ui/sidebar';

/** The top of a server's page, which stays there while scrolling. */
export function PageHeader({ title }: { title: string }) {
  return (
    <header className='sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/60 bg-background/75 px-4 backdrop-blur-xl'>
      <SidebarTrigger />
      <h1 className='font-heading text-lg font-extrabold'>{title}</h1>
    </header>
  );
}
