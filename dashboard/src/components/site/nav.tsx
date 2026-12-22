'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { cn } from 'cn';
import type { LucideIcon } from 'lucide-react';

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import { BASICS, FEATURES, type Guide, type GuideGroup, guidePath } from '@/lib/docs';
import { MORE_PAGES } from '@/lib/site';

/** The features' groups by column. The last one is the shortest, so it's under the first, and all columns are about as long. */
const COLUMNS: GuideGroup[][] = [[FEATURES[0], ...FEATURES.slice(4)], ...FEATURES.slice(1, 4).map((group) => [group])];

function MenuLink({ href, icon: Icon, title, about }: { href: string; icon: LucideIcon; title: string; about?: string }) {
  return (
    <li>
      <NavigationMenuLink asChild className='flex-row items-start gap-3 p-2.5'>
        <Link href={href}>
          <Icon className={cn('size-4 shrink-0 text-primary dark:text-ring', about && 'mt-0.5')} />
          <span>
            <span className='block leading-tight font-medium'>{title}</span>
            {about && <span className='mt-0.5 block text-xs text-muted-foreground'>{about}</span>}
          </span>
        </Link>
      </NavigationMenuLink>
    </li>
  );
}

function GuideLink({ guide: { slug, icon } }: { guide: Guide }) {
  const t = useTranslations('guides');
  return <MenuLink href={guidePath(slug)} icon={icon} title={t(`${slug}.title`)} about={t(`${slug}.about`)} />;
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
            {/* No taller than the screen below the header (h-14) with a gap, so on short screens it scrolls instead of being cut off */}
            <div className='grid max-h-[calc(100dvh-(--spacing(14))-(--spacing(6)))] w-[min(56rem,calc(100vw-16rem))] grid-cols-2 gap-x-2 gap-y-4 overflow-y-auto overscroll-contain p-3 lg:grid-cols-4'>
              {COLUMNS.map((groups) => (
                <div key={groups[0].label} className='space-y-4'>
                  {groups.map(({ label, guides }) => (
                    <div key={label}>
                      <p className='px-2.5 pb-1 font-heading font-extrabold'>{t(`docs.groups.${label}`)}</p>
                      <ul>
                        {guides.map(({ slug, icon }) => (
                          <MenuLink key={slug} href={guidePath(slug)} icon={icon} title={t(`guides.${slug}.title`)} />
                        ))}
                      </ul>
                    </div>
                  ))}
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
                  <Link href='/docs'>{t('site.allGuides')}</Link>
                </NavigationMenuLink>
              </li>
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuTrigger className='bg-transparent'>{t('site.more')}</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className='w-72 p-2'>
              {MORE_PAGES.map(({ page, href, icon }) => (
                <MenuLink key={page} href={href} icon={icon} title={t(`pages.${page}.label`)} about={t(`pages.${page}.short`)} />
              ))}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
