'use client';

import { useTranslations } from 'next-intl';
import type { ServerSummary } from 'bot/api';
import { ChevronsUpDown, LayoutGrid, Plus } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { ServerIcon } from '@/components/server-icon';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useLeaving } from '@/components/unsaved-provider';
import { onReturn } from '@/lib/on-return';
import type { ServerList } from '@/lib/servers';

interface ServerSwitcherProps extends ServerList {
  server: ServerSummary;
}

/** Switches between servers and stays on the same page, so the same setting can be looked at in another server. */
export function ServerSwitcher({ server, bot, servers, others }: ServerSwitcherProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { navigate } = useLeaving();
  const { setOpenMobile } = useSidebar();

  function leaveTo(href: string) {
    setOpen(false);
    setOpenMobile(false);
    if (href !== pathname) navigate(href);
  }
  const switchTo = (id: string) => leaveTo(pathname.replace(`/${server.id}`, `/${id}`));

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
            <SidebarMenuButton size='lg' aria-label={t('dashboard.switcher.label', { name: server.name })}>
              <ServerIcon name={server.name} icon={server.icon} />
              <span className='grid min-w-0 flex-1 leading-tight'>
                <span className='truncate font-medium'>{server.name}</span>
                <span className='truncate text-xs text-muted-foreground'>{t('common.members', { count: server.members })}</span>
              </span>
              <ChevronsUpDown className='text-muted-foreground' />
            </SidebarMenuButton>
          </PopoverTrigger>
          <PopoverContent align='start' className='w-(--radix-popover-trigger-width) min-w-64 p-0'>
            <Command defaultValue={server.id}>
              <CommandInput placeholder={t('dashboard.switcher.find')} />
              <CommandList>
                <CommandEmpty>{t('dashboard.switcher.none')}</CommandEmpty>
                <CommandGroup heading={t('dashboard.switcher.servers')}>
                  {servers.map((entry) => (
                    // Found by its name, and told apart by its ID, as two can have the same name
                    <CommandItem
                      key={entry.id}
                      value={entry.id}
                      keywords={[entry.name]}
                      data-checked={entry.id === server.id}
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
