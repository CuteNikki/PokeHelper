'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import { BASICS, FEATURES, type Guide, guidePath } from '@/lib/docs';

function GuideLink({ guide: { slug, icon: Icon } }: { guide: Guide }) {
  const t = useTranslations('guides');
  return (
    <li>
      <NavigationMenuLink asChild className='flex-row items-start gap-3 p-2.5'>
        <Link href={guidePath(slug)}>
          <Icon className='mt-0.5 size-4 shrink-0 text-primary dark:text-ring' />
          <span>
            <span className='block leading-tight font-medium'>{t(`${slug}.title`)}</span>
            <span className='mt-0.5 block text-xs text-muted-foreground'>{t(`${slug}.about`)}</span>
          </span>
        </Link>
      </NavigationMenuLink>
    </li>
  );
}

/** The menus at the top of the site, where there's room for them. */
export function SiteNav() {
  const t = useTranslations();
  return (
    <NavigationMenu className='max-md:hidden'>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger className='bg-transparent'>{t('site.features')}</NavigationMenuTrigger>
          <NavigationMenuContent>
            <div className='grid w-[min(60rem,calc(100vw-6rem))] grid-cols-2 gap-x-2 gap-y-4 p-3 lg:grid-cols-4'>
              {FEATURES.map(({ label, guides }) => (
                <div key={label}>
                  <p className='px-2.5 pb-1 font-heading font-extrabold'>{t(`docs.groups.${label}`)}</p>
                  <ul>
                    {guides.map((guide) => (
                      <GuideLink key={guide.slug} guide={guide} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuTrigger className='bg-transparent'>{t('site.docs')}</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className='w-72 p-2'>
              {BASICS.guides.map((guide) => (
                <GuideLink key={guide.slug} guide={guide} />
              ))}
              <li className='mt-2 border-t pt-2'>
                <NavigationMenuLink asChild className='p-2.5 font-medium'>
                  <Link href='/faq'>{t('pages.faq.title')}</Link>
                </NavigationMenuLink>
              </li>
              <li>
                <NavigationMenuLink asChild className='p-2.5 font-medium'>
                  <Link href='/docs'>{t('site.allGuides')}</Link>
                </NavigationMenuLink>
              </li>
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
