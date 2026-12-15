'use client';

import { useTranslations } from 'next-intl';
import { Menu } from 'lucide-react';
import { useState } from 'react';

import { DocsNav } from '@/components/docs/nav';
import { LanguageMenu } from '@/components/language-menu';
import { ThemeMenu } from '@/components/theme-menu';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

/** Everything from the menus at the top, where there's no room for them. */
export function MobileMenu() {
  const t = useTranslations('site');
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant='ghost' size='icon' aria-label={t('menu')} className='md:hidden'>
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side='left' aria-describedby={undefined} className='gap-0'>
        <SheetHeader className='flex-row items-center gap-1 border-b pr-12'>
          <SheetTitle className='font-heading text-lg font-extrabold'>{t('guides')}</SheetTitle>
          <LanguageMenu className='ml-auto' />
          <ThemeMenu />
        </SheetHeader>
        {/* Following a link closes it */}
        <div
          className='overflow-y-auto p-4'
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) setOpen(false);
          }}
        >
          <DocsNav />
        </div>
      </SheetContent>
    </Sheet>
  );
}
