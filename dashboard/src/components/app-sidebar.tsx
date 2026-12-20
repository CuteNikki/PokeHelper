'use client';

import { useTranslations } from 'next-intl';
import type { ServerSummary } from 'bot/api';
import { ChartLine, Gavel, History, LayoutDashboard, type LucideIcon, Server, Sparkles, SquareSlash } from 'lucide-react';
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
import { guideFor, guideOf } from '@/lib/docs';
import { ADMIN_PATH, ADMIN_USAGE_PATH, FEATURE_GROUPS, ME_PAGES, ME_PATH, mePath, PAGES_AFTER, serverPath } from '@/lib/pages';
import type { ServerList } from '@/lib/servers';

interface AppSidebarProps {
  /** The server whose pages are listed, or null for their own settings. */
  server: ServerSummary | null;
  list: ServerList;
  user: DiscordUser;
  /** For the pages only the bot's developers see, instead of their own settings. */
  isAdmin?: boolean;
}

/** A page's link: null for a feature without a page here, undefined while the server loads. */
function PageItem({ name, icon: Icon, href, isActive }: { name: string; icon: LucideIcon; href: string | null | undefined; isActive: boolean }) {
  const pathname = usePathname();
  const { leaveLink } = useLeaving();
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenuItem>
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
}

/** The pages of a server, by group. Without a server, while it loads, they're in place but lead nowhere yet. */
function Pages({ serverId }: { serverId?: string }) {
  const t = useTranslations();
  const pathname = usePathname();
  const pathTo = (path?: string) => (serverId ? serverPath(serverId, path) : undefined);
  const overview = pathTo();

  return (
    <SidebarContent inert={!serverId}>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            <PageItem name={t('dashboard.overview')} icon={LayoutDashboard} href={overview} isActive={pathname === overview} />
            <PageItem name={t('insights.title')} icon={ChartLine} href={pathTo('insights')} isActive={pathname === pathTo('insights')} />
            <PageItem
              name={t('casesPage.title')}
              icon={Gavel}
              href={pathTo('cases')}
              isActive={pathname === pathTo('cases') || (serverId !== undefined && pathname.startsWith(`${pathTo('cases')}/`))}
            />
            <PageItem name={t('historyPage.title')} icon={History} href={pathTo('history')} isActive={pathname === pathTo('history')} />
            <PageItem
              name={t('commandsPage.title')}
              icon={SquareSlash}
              href={pathTo('commands')}
              isActive={pathname === pathTo('commands') || (serverId !== undefined && pathname.startsWith(`${pathTo('commands')}/`))}
            />
            <PageItem name={t('guides.bot-look.title')} icon={Sparkles} href={pathTo('bot-look')} isActive={pathname === pathTo('bot-look')} />
          </SidebarMenu>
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
                const isAt = (address: string | null | undefined) =>
                  pathname === address || (address !== null && address !== undefined && pathname.startsWith(`${address}/`));
                return [
                  <PageItem key={name} name={name} icon={page.card?.icon ?? icon} href={href} isActive={isAt(href)} />,
                  ...(PAGES_AFTER[page.path ?? ''] ?? []).map((after) => {
                    const guide = guideOf(after.guide);
                    return (
                      <PageItem
                        key={after.path}
                        name={t(`guides.${after.guide}.title`)}
                        icon={guide.icon}
                        href={pathTo(after.path)}
                        isActive={isAt(pathTo(after.path))}
                      />
                    );
                  }),
                ];
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </SidebarContent>
  );
}

/** The pages of their own settings. */
function MePages() {
  const t = useTranslations();
  const pathname = usePathname();
  return (
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            <PageItem name={t('dashboard.overview')} icon={LayoutDashboard} href={ME_PATH} isActive={pathname === ME_PATH} />
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup>
        <SidebarGroupLabel>{t('me.group')}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {ME_PAGES.map((page) => {
              const href = mePath(page.path);
              return (
                <PageItem
                  key={page.path}
                  name={t(`me.${page.name}.title`)}
                  icon={page.icon}
                  href={href}
                  isActive={pathname === href || pathname.startsWith(`${href}/`)}
                />
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  );
}

/** The pages only the bot's developers see. */
function AdminPages() {
  const t = useTranslations('admin');
  const pathname = usePathname();
  return (
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            <PageItem
              name={t('servers.title')}
              icon={Server}
              href={ADMIN_PATH}
              isActive={pathname === ADMIN_PATH || (pathname.startsWith(`${ADMIN_PATH}/`) && pathname !== ADMIN_USAGE_PATH)}
            />
            <PageItem name={t('usage.title')} icon={ChartLine} href={ADMIN_USAGE_PATH} isActive={pathname === ADMIN_USAGE_PATH} />
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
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

export function AppSidebar({ server, list, user, isAdmin = false }: AppSidebarProps) {
  return (
    <Sidebar>
      <Header>
        <ServerSwitcher server={server} user={user} isAdmin={isAdmin} {...list} />
      </Header>
      {server ? <Pages serverId={server.id} /> : isAdmin ? <AdminPages /> : <MePages />}
      <SidebarFooter>
        <UserMenu user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}

/** The sidebar while a server loads, the same but for what comes from Discord. With `place`, for their own settings or the developers' pages. */
export function AppSidebarSkeleton({ place = 'server' }: { place?: 'server' | 'me' | 'admin' }) {
  return (
    <Sidebar>
      <Header>
        <ButtonSkeleton lines={2} />
      </Header>
      {place === 'me' ? <MePages /> : place === 'admin' ? <AdminPages /> : <Pages />}
      <SidebarFooter>
        <ButtonSkeleton round lines={1} />
      </SidebarFooter>
    </Sidebar>
  );
}
