import { Logo } from '@/components/site/logo';
import { MobileMenu } from '@/components/site/mobile-menu';
import { SiteNav } from '@/components/site/nav';
import { LanguageMenu } from '@/components/language-menu';
import { ThemeMenu } from '@/components/theme-menu';

/** The top of the site. The account, which brings the phone menu, is passed in, as pages for errors can't know who's logged in: they get the menu alone. */
export function SiteHeader({ account }: { account?: React.ReactNode }) {
  return (
    <header className='sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl'>
      <div className='shell flex h-14 items-center gap-2'>
        <Logo className='md:mr-4' />
        <SiteNav />
        <div className='ml-auto flex items-center gap-2'>
          <LanguageMenu className='max-md:hidden' />
          <ThemeMenu className='max-md:hidden' />
          {account ?? <MobileMenu user={null} />}
        </div>
      </div>
    </header>
  );
}
