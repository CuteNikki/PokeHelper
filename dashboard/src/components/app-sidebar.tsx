'use client';

import { useTranslations } from 'next-intl';
import type { ServerSummary } from 'bot/api';
import { LayoutDashboard, type LucideIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';

import { Logo } from '@/components/site/logo';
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
  useSidebar,
} from '@/components/ui/sidebar';
import { useLeaving } from '@/components/unsaved-provider';
import { UserMenu } from '@/components/user-menu';
import type { DiscordUser } from '@/lib/discord';
import { guideFor } from '@/lib/docs';
import { FEATURE_GROUPS, serverPath } from '@/lib/pages';
import type { ServerList } from '@/lib/servers';

interface AppSidebarProps {
  server: ServerSummary;
  list: ServerList;
  user: DiscordUser;
}

export function AppSidebar({ server, list, user }: AppSidebarProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const { leaveLink } = useLeaving();
  const { setOpenMobile } = useSidebar();

  const item = (name: string, Icon: LucideIcon, href: string | null) => (
    <SidebarMenuItem key={name}>
      {href ? (
        <SidebarMenuButton asChild isActive={pathname === href}>
          <a
            href={href}
            aria-current={pathname === href ? 'page' : undefined}
            onClick={(event) => {
              if (leaveLink(event)) setOpenMobile(false);
            }}
          >
            <Icon />
            <span>{name}</span>
          </a>
        </SidebarMenuButton>
      ) : (
        <SidebarMenuButton disabled>
          <Icon />
          <span>{name}</span>
        </SidebarMenuButton>
      )}
    </SidebarMenuItem>
  );

  return (
    <Sidebar>
      <SidebarHeader>
        <div className='flex h-10 items-center px-2' onClickCapture={leaveLink}>
          <Logo />
        </div>
        <ServerSwitcher server={server} {...list} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>{item(t('dashboard.overview'), LayoutDashboard, serverPath(server.id))}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {FEATURE_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{t(`dashboard.groups.${group.label}`)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.pages.map((page) => {
                  const { slug, icon } = guideFor(page.feature);
                  return item(t(`guides.${slug}.title`), icon, page.path ? serverPath(server.id, page.path) : null);
                })}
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
