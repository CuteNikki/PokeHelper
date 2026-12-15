'use client';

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

function GuideLink({ guide: { slug, title, description, icon: Icon } }: { guide: Guide }) {
  return (
    <li>
      <NavigationMenuLink asChild className='flex-row items-start gap-3 p-2.5'>
        <Link href={guidePath(slug)}>
          <Icon className='mt-0.5 size-4 text-primary dark:text-ring' />
          <span>
            <span className='block leading-tight font-medium'>{title}</span>
            <span className='mt-0.5 block text-xs text-muted-foreground'>{description}</span>
          </span>
        </Link>
      </NavigationMenuLink>
    </li>
  );
}

/** The menus at the top of the site, where there's room for them. */
export function SiteNav() {
  return (
    <NavigationMenu className='max-md:hidden'>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger className='bg-transparent'>Features</NavigationMenuTrigger>
          <NavigationMenuContent>
            <div className='grid w-[min(60rem,calc(100vw-6rem))] grid-cols-2 gap-x-2 gap-y-4 p-3 lg:grid-cols-4'>
              {FEATURES.map(({ label, guides }) => (
                <div key={label}>
                  <p className='px-2.5 pb-1 font-heading font-extrabold'>{label}</p>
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
          <NavigationMenuTrigger className='bg-transparent'>Docs</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className='w-72 p-2'>
              {BASICS.guides.map((guide) => (
                <GuideLink key={guide.slug} guide={guide} />
              ))}
              <li className='mt-2 border-t pt-2'>
                <NavigationMenuLink asChild className='p-2.5 font-medium'>
                  <Link href='/docs'>All guides</Link>
                </NavigationMenuLink>
              </li>
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
