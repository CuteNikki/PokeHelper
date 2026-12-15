'use client';

import type { ServerSummary } from 'bot/api';
import { ChevronsUpDown, Plus } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { ServerIcon } from '@/components/server-icon';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useLeaving } from '@/components/unsaved-provider';
import { onReturn } from '@/lib/on-return';
import type { ServerList } from '@/lib/servers';

const membersOf = ({ members }: ServerSummary) => `${members.toLocaleString('en')} ${members === 1 ? 'member' : 'members'}`;

interface ServerSwitcherProps extends ServerList {
  server: ServerSummary;
}

/** Switches between servers and stays on the same page, so the same setting can be looked at in another server. */
export function ServerSwitcher({ server, bot, servers, others }: ServerSwitcherProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { navigate } = useLeaving();
  const { setOpenMobile } = useSidebar();

  function switchTo(id: string) {
    setOpen(false);
    setOpenMobile(false);
    if (id !== server.id) navigate(pathname.replace(`/${server.id}`, `/${id}`));
  }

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
            <SidebarMenuButton size='lg' aria-label={`${server.name}, switch server`}>
              <ServerIcon name={server.name} icon={server.icon} />
              <span className='grid min-w-0 flex-1 leading-tight'>
                <span className='truncate font-medium'>{server.name}</span>
                <span className='truncate text-xs text-muted-foreground'>{membersOf(server)}</span>
              </span>
              <ChevronsUpDown className='text-muted-foreground' />
            </SidebarMenuButton>
          </PopoverTrigger>
          <PopoverContent align='start' className='w-(--radix-popover-trigger-width) min-w-64 p-0'>
            <Command defaultValue={server.id}>
              <CommandInput placeholder='Find a server' />
              <CommandList>
                <CommandEmpty>No server found.</CommandEmpty>
                <CommandGroup heading='Your servers'>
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
                  <CommandGroup heading={`Add ${bot.name} to`}>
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
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
