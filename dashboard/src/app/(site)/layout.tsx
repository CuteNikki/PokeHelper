import { HeaderSearch } from '@/components/designs/dex/header-search';
import { searchGroups } from '@/components/docs/search-groups';
import { Account } from '@/components/site/account';
import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';
import { CONTENT_ID } from '@/components/skip-link';
import { currentDesign } from '@/lib/current-design';

/** The pages that aren't about one server. */
export default async function SiteLayout({ children }: LayoutProps<'/'>) {
  const isDex = (await currentDesign()) === 'dex';
  return (
    <div className='flex min-h-svh flex-col'>
      <SiteHeader account={<Account />} search={isDex && <HeaderSearch groups={await searchGroups()} />} />
      <main id={CONTENT_ID} tabIndex={-1} className='flex-1 scroll-mt-14 outline-none'>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
