'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, LayoutDashboard, LogOut, type LucideIcon, Plus, UserCog } from 'lucide-react';
import Link from 'next/link';
import { startTransition } from 'react';

import { logOut } from '@/app/login/actions';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { DiscordUser } from '@/lib/discord';
import { ME_PATH } from '@/lib/pages';
import { cn } from 'cn';

/** Where someone logged in can go from anywhere on the site. The invite is a plain link, as it leaves for Discord. */
export const ACCOUNT_LINKS: { href: string; icon: LucideIcon; label: 'site.servers' | 'site.yourSettings' | 'site.addToServer'; isExternal?: boolean }[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'site.servers' },
  { href: ME_PATH, icon: UserCog, label: 'site.yourSettings' },
  { href: '/invite', icon: Plus, label: 'site.addToServer', isExternal: true },
];

/** Someone's Discord avatar, in the size of a button. */
export function Avatar({ user, className }: { user: DiscordUser; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
  return <img src={user.avatar} alt='' className={cn('size-8 shrink-0 rounded-full', className)} />;
}

/** Who's logged in, with where they can go from anywhere on the site. */
export function AccountMenu({ user, className }: { user: DiscordUser; className?: string }) {
  const t = useTranslations();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('site.account')}
        className={cn('rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50', className)}
      >
        <Avatar user={user} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-56'>
        <DropdownMenuLabel className='truncate'>{user.name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {ACCOUNT_LINKS.map(({ href, icon: Icon, label, isExternal }) => (
          <DropdownMenuItem key={href} asChild>
            {isExternal ? (
              <a href={href}>
                <Icon />
                {t(label)}
              </a>
            ) : (
              <Link href={href} prefetch={false}>
                <Icon />
                {t(label)}
              </Link>
            )}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem asChild>
          <Link href='/docs'>
            <BookOpen />
            {t('common.documentation')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => startTransition(logOut)}>
          <LogOut />
          {t('site.logOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
