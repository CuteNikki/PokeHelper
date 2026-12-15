'use client';

import { ChevronsUpDown, Plus } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { ServerIcon } from '@/components/server-icon';
import { useSettings } from '@/components/settings-provider';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { OTHER_SERVERS, SERVERS, type Server } from '@/lib/sample';

const membersOf = (server: Server) => `${server.members.toLocaleString('en')} members`;

/** Switches between servers and stays on the same page, so the same setting can be looked at in another server. */
export function ServerSwitcher({ server }: { server: Server }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { navigate } = useSettings();
  const { setOpenMobile } = useSidebar();

  function switchTo(id: string) {
    setOpen(false);
    setOpenMobile(false);
    if (id !== server.id) navigate(pathname.replace(`/${server.id}`, `/${id}`));
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <SidebarMenuButton size='lg' aria-label={`${server.name}, switch server`}>
              <ServerIcon name={server.name} hue={server.hue} />
              <span className='grid min-w-0 flex-1 leading-tight'>
                <span className='truncate font-medium'>{server.name}</span>
                <span className='truncate text-xs text-muted-foreground'>{membersOf(server)}</span>
              </span>
              <ChevronsUpDown className='text-muted-foreground' />
            </SidebarMenuButton>
          </PopoverTrigger>
          <PopoverContent align='start' className='w-(--radix-popover-trigger-width) min-w-64 p-0'>
            <Command>
              <CommandInput placeholder='Find a server' />
              <CommandList>
                <CommandEmpty>No server found.</CommandEmpty>
                <CommandGroup heading='Your servers'>
                  {SERVERS.map((entry) => (
                    <CommandItem key={entry.id} value={entry.name} data-checked={entry.id === server.id} onSelect={() => switchTo(entry.id)}>
                      <ServerIcon name={entry.name} hue={entry.hue} className='size-6 rounded-md text-xs' />
                      <span className='truncate'>{entry.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandGroup heading='Add Poke Helper to'>
                  {OTHER_SERVERS.map((entry) => (
                    <CommandItem key={entry.id} value={entry.name} onSelect={() => toast(`This will open Discord to add the bot to ${entry.name}.`)}>
                      <ServerIcon name={entry.name} hue={entry.hue} className='size-6 rounded-md text-xs' />
                      <span className='truncate'>{entry.name}</span>
                      <CommandShortcut>
                        <Plus className='size-4' />
                      </CommandShortcut>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
