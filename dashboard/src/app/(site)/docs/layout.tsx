import { DocsNav } from '@/components/docs/nav';
import { DocsSearch } from '@/components/docs/search';
import { searchGroups } from '@/components/docs/search-groups';

export default async function DocsLayout({ children }: LayoutProps<'/docs'>) {
  return (
    <div className='shell grid gap-x-12 gap-y-8 py-8 sm:py-12 lg:grid-cols-[16rem_minmax(0,1fr)]'>
      <div>
        {/* As high as the window under the header, with the list scrolling on its own */}
        <div className='flex flex-col gap-6 lg:sticky lg:top-14 lg:-my-12 lg:h-[calc(100svh-3.5rem)] lg:py-12'>
          <DocsSearch groups={await searchGroups()} className='h-10 w-full justify-start rounded-xl text-muted-foreground' />
          {/* The scrollbar is beside the list, which stays as wide as the search */}
          <div className='-mr-4 min-h-0 scrollbar-gutter-stable overflow-y-auto pr-1.5 max-lg:hidden'>
            <DocsNav />
          </div>
        </div>
      </div>
      <div className='min-w-0'>{children}</div>
    </div>
  );
}
