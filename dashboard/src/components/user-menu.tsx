'use client';

import { useTranslations } from 'next-intl';
import { ChevronsUpDown, LogOut, MessageCircleQuestionMark, UserCog } from 'lucide-react';

import { logOut } from '@/app/login/actions';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LanguageItems } from '@/components/language-menu';
import { ThemeItems } from '@/components/theme-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useLeaving } from '@/components/unsaved-provider';
import type { DiscordUser } from '@/lib/discord';
import { ME_PATH, mePath } from '@/lib/pages';

/** Who's logged in, with how the dashboard looks and logging out. */
export function UserMenu({ user }: { user: DiscordUser }) {
  const t = useTranslations('site');
  const { leave, navigate } = useLeaving();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size='lg'>
              {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
              <img src={user.avatar} alt='' className='size-8 rounded-full' />
              <span className='truncate font-medium'>{user.name}</span>
              <ChevronsUpDown className='ml-auto text-muted-foreground' />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side='top' align='start' className='w-(--radix-dropdown-menu-trigger-width)'>
            <DropdownMenuLabel>{t('appearance')}</DropdownMenuLabel>
            <ThemeItems />
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('language')}</DropdownMenuLabel>
            <LanguageItems />
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate(ME_PATH)}>
              <UserCog />
              {t('yourSettings')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate(mePath('feedback'))}>
              <MessageCircleQuestionMark />
              {t('feedback')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => leave(logOut)}>
              <LogOut />
              {t('logOut')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
