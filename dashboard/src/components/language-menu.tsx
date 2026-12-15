'use client';

import { Languages } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { startTransition } from 'react';

import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { setLocale } from '@/i18n/actions';
import { type Locale, LOCALE_NAMES, LOCALES } from '@/i18n/locales';

const pick = (locale: Locale) => startTransition(() => setLocale(locale));

/** The languages of the site, for a menu. */
export function LanguageItems() {
  return (
    <DropdownMenuRadioGroup value={useLocale()} onValueChange={(value) => pick(value as Locale)}>
      {LOCALES.map((locale) => (
        <DropdownMenuRadioItem key={locale} value={locale} lang={locale}>
          {LOCALE_NAMES[locale]}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

export function LanguageMenu({ className }: { className?: string }) {
  const t = useTranslations('site');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' aria-label={t('language')} className={className}>
          <Languages />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <LanguageItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The languages next to each other, at the end of every page. */
export function LanguageLinks() {
  const current = useLocale();
  return (
    <ul className='flex gap-4'>
      {LOCALES.map((locale) => (
        <li key={locale}>
          <button
            type='button'
            lang={locale}
            aria-current={locale === current ? 'true' : undefined}
            onClick={() => pick(locale)}
            className='underline-offset-4 hover:underline aria-[current]:text-foreground'
          >
            {LOCALE_NAMES[locale]}
          </button>
        </li>
      ))}
    </ul>
  );
}
