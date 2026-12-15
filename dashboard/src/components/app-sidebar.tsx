'use client';

import type { ServerSummary } from 'bot/api';
import {
  Cake,
  Gift,
  Hash,
  Lightbulb,
  ListChecks,
  type LucideIcon,
  MessageSquareText,
  ScrollText,
  Star,
  Ticket,
  TrendingUp,
  UserPlus,
  Volume2,
} from 'lucide-react';

import { ServerSwitcher } from '@/components/server-switcher';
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
import { UserMenu } from '@/components/user-menu';
import type { DiscordUser } from '@/lib/discord';
import type { ServerList } from '@/lib/servers';

// Only the welcome page exists yet. The others are the bot's features that get a page later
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

interface AppSidebarProps {
  server: ServerSummary;
  list: ServerList;
  user: DiscordUser;
}

export function AppSidebar({ server, list, user }: AppSidebarProps) {
  return (
    <Sidebar>
      <SidebarHeader>
        <ServerSwitcher server={server} {...list} />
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
        <UserMenu user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
