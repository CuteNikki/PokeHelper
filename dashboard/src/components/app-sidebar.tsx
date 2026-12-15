'use client';

import {
  Cake,
  Gift,
  Hash,
  Lightbulb,
  ListChecks,
  type LucideIcon,
  MessageSquareText,
  Palette,
  ScrollText,
  Star,
  Ticket,
  TrendingUp,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { useTheme } from 'next-themes';

import { ServerSwitcher } from '@/components/server-switcher';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import type { Server } from '@/lib/sample';

// Only the welcome page exists in the prototype. The others are the bot's features that get a page later
const GROUPS: { label: string; pages: { name: string; icon: LucideIcon; isReady?: boolean }[] }[] = [
  {
    label: 'Messages',
    pages: [
      { name: 'Welcome and leave', icon: UserPlus, isReady: true },
      { name: 'Custom messages', icon: MessageSquareText },
      { name: 'Role menus', icon: ListChecks },
    ],
  },
  {
    label: 'Community',
    pages: [
      { name: 'Leveling', icon: TrendingUp },
      { name: 'Birthdays', icon: Cake },
      { name: 'Giveaways', icon: Gift },
      { name: 'Starboard', icon: Star },
      { name: 'Suggestions', icon: Lightbulb },
      { name: 'Counting', icon: Hash },
    ],
  },
  {
    label: 'Server',
    pages: [
      { name: 'Tickets', icon: Ticket },
      { name: 'Temporary voice', icon: Volume2 },
      { name: 'Logs', icon: ScrollText },
    ],
  },
];

function ThemeMenu() {
  const { theme, setTheme } = useTheme();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton>
              <Palette />
              <span>Appearance</span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side='top' align='start'>
            <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
              <DropdownMenuRadioItem value='system'>System</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value='light'>Light</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value='dark'>Dark</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar({ server }: { server: Server }) {
  return (
    <Sidebar>
      <SidebarHeader>
        <ServerSwitcher server={server} />
      </SidebarHeader>
      <SidebarContent>
        {GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.pages.map((page) => (
                  <SidebarMenuItem key={page.name}>
                    <SidebarMenuButton isActive={page.isReady} aria-current={page.isReady ? 'page' : undefined} disabled={!page.isReady}>
                      <page.icon />
                      <span>{page.name}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <ThemeMenu />
      </SidebarFooter>
    </Sidebar>
  );
}
