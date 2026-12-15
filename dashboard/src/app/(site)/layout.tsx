import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';

/** The pages that aren't about one server. */
export default function SiteLayout({ children }: LayoutProps<'/'>) {
  return (
    <div data-site className='flex min-h-svh flex-col'>
      <SiteHeader />
      <main className='flex-1'>{children}</main>
      <SiteFooter />
    </div>
  );
}
