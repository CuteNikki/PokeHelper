'use client';

import { useTranslations } from 'next-intl';
import type { ServerSummary } from 'bot/api';
import { ChevronsUpDown, LayoutGrid, Plus } from 'lucide-react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { ServerIcon } from '@/components/server-icon';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useLeaving } from '@/components/unsaved-provider';
import type { DiscordUser } from '@/lib/discord';
import { ADMIN_PATH, ME_PATH, pathOnServer, serverPath } from '@/lib/pages';
import { onReturn } from '@/lib/on-return';
import type { ServerList } from '@/lib/servers';

/** The values of their own settings and the developers' pages in the list, which no server's ID can be. */
const ME_VALUE = 'me';
const ADMIN_VALUE = 'admin';

interface ServerSwitcherProps extends ServerList {
  /** The server whose pages are shown, or null for their own settings. */
  server: ServerSummary | null;
  user: DiscordUser;
  /** On the pages only the bot's developers see. */
  isAdmin: boolean;
}

/** Switches between servers and stays on the same page, so the same setting can be looked at in another server. Their own settings are first. */
export function ServerSwitcher({ server, user, isAdmin, bot, servers, others, isDeveloper }: ServerSwitcherProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const params = useParams();
  const router = useRouter();
  const { navigate } = useLeaving();
  const { setOpenMobile } = useSidebar();

  function leaveTo(href: string) {
    setOpen(false);
    setOpenMobile(false);
    if (href !== pathname) navigate(href);
  }
  // From their own settings, which no server has, to the server's overview
  const switchTo = (id: string) => leaveTo(server ? pathOnServer(pathname, params, id) : serverPath(id));
  const current = server ? server.name : t(isAdmin ? 'admin.title' : 'dashboard.switcher.yourSettings');

  function addTo(invite: string) {
    setOpen(false);
    window.open(invite, '_blank', 'noopener');
    onReturn(() => router.refresh());
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <SidebarMenuButton size='lg'>
              {server ? (
                <>
                  <ServerIcon name={server.name} icon={server.icon} />
                  <span className='grid min-w-0 flex-1 leading-tight'>
                    <span className='truncate font-medium'>{server.name}</span>
                    <span className='truncate text-xs text-muted-foreground'>{t('common.members', { count: server.members })}</span>
                  </span>
                </>
              ) : isAdmin ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
                  <img src={bot.avatar} alt='' className='size-8 shrink-0 rounded-lg' />
                  <span className='grid min-w-0 flex-1 leading-tight'>
                    <span className='truncate font-medium'>{current}</span>
                    <span className='truncate text-xs text-muted-foreground'>{t('admin.onlyDevelopers')}</span>
                  </span>
                </>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
                  <img src={user.avatar} alt='' className='size-8 shrink-0 rounded-lg' />
                  <span className='grid min-w-0 flex-1 leading-tight'>
                    <span className='truncate font-medium'>{t('dashboard.switcher.yourSettings')}</span>
                    <span className='truncate text-xs text-muted-foreground'>{user.name}</span>
                  </span>
                </>
              )}
              <span className='sr-only'>{t('dashboard.switcher.label')}</span>
              <ChevronsUpDown className='text-muted-foreground' />
            </SidebarMenuButton>
          </PopoverTrigger>
          <PopoverContent aria-label={t('dashboard.switcher.find')} align='start' className='w-(--radix-popover-trigger-width) min-w-64 p-0'>
            <Command defaultValue={server?.id ?? (isAdmin ? ADMIN_VALUE : ME_VALUE)}>
              <CommandInput placeholder={t('dashboard.switcher.find')} />
              <CommandEmpty>{t('dashboard.switcher.none')}</CommandEmpty>
              <CommandList>
                <CommandGroup heading={t('dashboard.switcher.you')}>
                  <CommandItem
                    value={ME_VALUE}
                    keywords={[t('dashboard.switcher.yourSettings'), user.name]}
                    data-checked={!server && !isAdmin}
                    onSelect={() => leaveTo(ME_PATH)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
                    <img src={user.avatar} alt='' className='size-6 rounded-md' />
                    <span className='truncate'>{t('dashboard.switcher.yourSettings')}</span>
                  </CommandItem>
                  {isDeveloper && (
                    <CommandItem value={ADMIN_VALUE} keywords={[t('admin.title')]} data-checked={isAdmin} onSelect={() => leaveTo(ADMIN_PATH)}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
                      <img src={bot.avatar} alt='' className='size-6 rounded-md' />
                      <span className='truncate'>{t('admin.title')}</span>
                    </CommandItem>
                  )}
                </CommandGroup>
                <CommandGroup heading={t('dashboard.switcher.servers')}>
                  {servers.map((entry) => (
                    // Found by its name, and told apart by its ID, as two can have the same name
                    <CommandItem
                      key={entry.id}
                      value={entry.id}
                      keywords={[entry.name]}
                      data-checked={entry.id === server?.id}
                      onSelect={() => switchTo(entry.id)}
                    >
                      <ServerIcon name={entry.name} icon={entry.icon} className='size-6 rounded-md' />
                      <span className='truncate'>{entry.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                {others.length > 0 && (
                  <CommandGroup heading={t('dashboard.switcher.add', { bot: bot.name })}>
                    {others.map((entry) => (
                      <CommandItem key={entry.id} value={entry.id} keywords={[entry.name]} onSelect={() => addTo(entry.invite)}>
                        <ServerIcon name={entry.name} icon={entry.icon} className='size-6 rounded-md' />
                        <span className='truncate'>{entry.name}</span>
                        <CommandShortcut>
                          <Plus className='size-4' />
                        </CommandShortcut>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                <CommandGroup>
                  <CommandItem value='all servers' onSelect={() => leaveTo('/dashboard')}>
                    <span className='grid size-6 place-items-center'>
                      <LayoutGrid className='size-4' />
                    </span>
                    {t('dashboard.switcher.all')}
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
