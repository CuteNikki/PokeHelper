import { Account } from '@/components/site/account';
import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';
import { CONTENT_ID } from '@/components/skip-link';

/** The pages that aren't about one server. */
export default function SiteLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className='flex min-h-svh flex-col'>
      <SiteHeader account={<Account />} />
      <main id={CONTENT_ID} tabIndex={-1} className='flex-1 scroll-mt-14 outline-none'>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
