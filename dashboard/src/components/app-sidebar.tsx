'use client';

import { useTranslations } from 'next-intl';
import type { ServerSummary } from 'bot/api';
import { LayoutDashboard, type LucideIcon } from 'lucide-react';
import { cn } from 'cn';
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
import { Skeleton } from '@/components/ui/skeleton';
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

/** The pages of a server, by group. Without a server, while it loads, they're in place but lead nowhere yet. */
function Pages({ serverId }: { serverId?: string }) {
  const t = useTranslations();
  const pathname = usePathname();
  const { leaveLink } = useLeaving();
  const { setOpenMobile } = useSidebar();

  // A page's link: null for a feature without a page here, undefined while the server loads
  const item = (name: string, Icon: LucideIcon, href: string | null | undefined, isActive = pathname === href) => (
    <SidebarMenuItem key={name}>
      {href ? (
        <SidebarMenuButton asChild isActive={isActive}>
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
        // A page that's coming looks like one while the server loads, and only one that has no page here looks off
        <SidebarMenuButton disabled={href === null}>
          <Icon />
          <span>{name}</span>
        </SidebarMenuButton>
      )}
    </SidebarMenuItem>
  );
  const pathTo = (path?: string) => (serverId ? serverPath(serverId, path) : undefined);

  return (
    <SidebarContent inert={!serverId}>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>{item(t('dashboard.overview'), LayoutDashboard, pathTo())}</SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      {FEATURE_GROUPS.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{t(`dashboard.groups.${group.label}`)}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.pages.map((page) => {
                const { slug, icon } = guideFor(page.feature);
                const name = page.card ? t(`dashboard.cards.${page.card.name}.title`) : t(`guides.${slug}.title`);
                const href = page.path ? pathTo(page.path) : null;
                // Also for what's on it, like one of the role menus
                return item(name, page.card?.icon ?? icon, href, pathname === href || pathname.startsWith(`${href}/`));
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </SidebarContent>
  );
}

function Header({ children }: { children: React.ReactNode }) {
  const { leaveLink } = useLeaving();
  return (
    <SidebarHeader>
      <div className='flex h-10 items-center px-2' onClickCapture={leaveLink}>
        <Logo />
      </div>
      {children}
    </SidebarHeader>
  );
}

/** A large menu button's place, for the server switcher and the user menu while they load. */
function ButtonSkeleton({ round, lines }: { round?: boolean; lines: number }) {
  return (
    <div className='flex h-12 items-center gap-2 p-2'>
      <Skeleton className={cn('size-8 shrink-0', round ? 'rounded-full' : 'rounded-lg')} />
      <div className='grid flex-1 gap-1'>
        <Skeleton className='h-3.5 w-3/5' />
        {lines > 1 && <Skeleton className='h-3 w-2/5' />}
      </div>
    </div>
  );
}

export function AppSidebar({ server, list, user }: AppSidebarProps) {
  return (
    <Sidebar>
      <Header>
        <ServerSwitcher server={server} {...list} />
      </Header>
      <Pages serverId={server.id} />
      <SidebarFooter>
        <UserMenu user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}

/** The sidebar while a server loads, the same but for what comes from Discord. */
export function AppSidebarSkeleton() {
  return (
    <Sidebar>
      <Header>
        <ButtonSkeleton lines={2} />
      </Header>
      <Pages />
      <SidebarFooter>
        <ButtonSkeleton round lines={1} />
      </SidebarFooter>
    </Sidebar>
  );
}
