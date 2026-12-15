'use client';

import { BookOpen, LayoutDashboard, LogOut, Plus } from 'lucide-react';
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

/** Who's logged in, with where they can go from anywhere on the site. */
export function AccountMenu({ user }: { user: DiscordUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label='Your account' className='rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
        <img src={user.avatar} alt='' className='size-8 rounded-full' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-56'>
        <DropdownMenuLabel className='truncate'>{user.name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href='/dashboard' prefetch={false}>
            <LayoutDashboard />
            Your servers
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href='/invite'>
            <Plus />
            Add to a server
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href='/docs'>
            <BookOpen />
            Documentation
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => startTransition(logOut)}>
          <LogOut />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
