'use client';

import { useTranslations } from 'next-intl';
import { LogOut, Menu } from 'lucide-react';
import Link from 'next/link';
import { startTransition, useState } from 'react';

import { logOut } from '@/app/login/actions';
import { DocsNav, NAV_LINK } from '@/components/docs/nav';
import { LanguageMenu } from '@/components/language-menu';
import { ACCOUNT_LINKS, Avatar } from '@/components/site/account-menu';
import { ThemeMenu } from '@/components/theme-menu';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import type { DiscordUser } from '@/lib/discord';

/** Everything from the menus at the top, and the account, where there's no room for them. It opens from the avatar, or a menu button for someone not logged in. */
export function MobileMenu({ user }: { user: DiscordUser | null }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {user ? (
          <button type='button' aria-label={t('site.menu')} className='rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden'>
            <Avatar user={user} />
          </button>
        ) : (
          <Button variant='ghost' size='icon' aria-label={t('site.menu')} className='md:hidden'>
            <Menu />
          </Button>
        )}
      </SheetTrigger>
      <SheetContent side='right' aria-describedby={undefined} className='gap-0'>
        <SheetHeader className='flex-row items-center gap-1 border-b pr-12'>
          <SheetTitle className='font-heading text-lg font-extrabold'>{t('site.menu')}</SheetTitle>
          <LanguageMenu className='ml-auto' />
          <ThemeMenu />
        </SheetHeader>
        {/* Following a link closes it */}
        <div
          className='grid grid-cols-1 gap-7 overflow-y-auto p-4'
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) setOpen(false);
          }}
        >
          {user && (
            <div>
              <p className='flex min-w-0 items-center gap-2.5 px-3 font-heading font-extrabold'>
                <Avatar user={user} />
                <span className='truncate'>{user.name}</span>
              </p>
              <ul aria-label={t('site.account')} className='mt-2 grid gap-0.5'>
                {ACCOUNT_LINKS.map(({ href, icon: Icon, label, isExternal }) => (
                  <li key={href}>
                    {isExternal ? (
                      <a href={href} className={NAV_LINK}>
                        <Icon className='size-4 shrink-0' />
                        {t(label)}
                      </a>
                    ) : (
                      <Link href={href} prefetch={false} className={NAV_LINK}>
                        <Icon className='size-4 shrink-0' />
                        {t(label)}
                      </Link>
                    )}
                  </li>
                ))}
                <li>
                  <button type='button' className={`${NAV_LINK} w-full`} onClick={() => startTransition(logOut)}>
                    <LogOut className='size-4 shrink-0' />
                    {t('site.logOut')}
                  </button>
                </li>
              </ul>
            </div>
          )}
          <DocsNav />
        </div>
      </SheetContent>
    </Sheet>
  );
}
