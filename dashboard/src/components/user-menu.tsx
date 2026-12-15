'use client';

import { ChevronsUpDown, LogOut } from 'lucide-react';
import { useTheme } from 'next-themes';

import { logOut } from '@/app/login/actions';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useLeaving } from '@/components/unsaved-provider';
import type { DiscordUser } from '@/lib/discord';

/** Who's logged in, with how the dashboard looks and logging out. */
export function UserMenu({ user }: { user: DiscordUser }) {
  const { theme, setTheme } = useTheme();
  const { leave } = useLeaving();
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
            <DropdownMenuLabel>Appearance</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
              <DropdownMenuRadioItem value='system'>System</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value='light'>Light</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value='dark'>Dark</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => leave(logOut)}>
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
