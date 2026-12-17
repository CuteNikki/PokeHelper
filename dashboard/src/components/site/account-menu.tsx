'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, LayoutDashboard, LogOut, Plus, UserCog } from 'lucide-react';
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

/** Who's logged in, with where they can go from anywhere on the site. */
export function AccountMenu({ user }: { user: DiscordUser }) {
  const t = useTranslations();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={t('site.account')} className='rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
        <img src={user.avatar} alt='' className='size-8 rounded-full' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-56'>
        <DropdownMenuLabel className='truncate'>{user.name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href='/dashboard' prefetch={false}>
            <LayoutDashboard />
            {t('site.servers')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={ME_PATH} prefetch={false}>
            <UserCog />
            {t('site.yourSettings')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href='/invite'>
            <Plus />
            {t('site.addToServer')}
          </a>
        </DropdownMenuItem>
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
