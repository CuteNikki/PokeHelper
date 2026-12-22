'use client';

import { Hash } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

import { RoleName } from '@/components/editor/role-name';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFocusAfterPick } from '@/hooks/use-focus-after-pick';
import type { MessageData } from '@/lib/placeholders';

interface MentionPickerProps {
  /** The button that opens it. */
  children: ReactNode;
  server: MessageData['server'];
  /** A channel or role written by name, like #rules or @Member. */
  onPick: (mention: string) => void;
}

/** A popup to mention one of the server's channels or roles. */
export function MentionPicker({ children, server, onPick }: MentionPickerProps) {
  const t = useTranslations('editor.mention');
  const { onPicked, onCloseAutoFocus } = useFocusAfterPick();
  const [open, setOpen] = useState(false);
  // Ones the bot can't see are left out, like in the other pickers
  const channels = server.channels.filter((channel) => channel.canView);
  const pick = (mention: string) => {
    onPicked();
    setOpen(false);
    onPick(mention);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent aria-label={t('search')} align='start' className='w-72 p-0' onCloseAutoFocus={onCloseAutoFocus}>
        {/* Searched by name only, not by the IDs that tell the items apart */}
        <Command filter={(_value, search, keywords) => Number(keywords?.some((name) => name.toLowerCase().includes(search.toLowerCase())) ?? false)}>
          <CommandInput placeholder={t('search')} />
          <CommandList>
            <CommandEmpty>{t('none')}</CommandEmpty>
            {channels.length > 0 && (
              <CommandGroup heading={t('channels')}>
                {channels.map((channel) => (
                  <CommandItem key={channel.id} value={`channel-${channel.id}`} keywords={[channel.name]} onSelect={() => pick(`#${channel.name}`)}>
                    <Hash className='text-muted-foreground' />
                    <span className='truncate'>{channel.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {server.roles.length > 0 && (
              <CommandGroup heading={t('roles')}>
                {server.roles.map((role) => (
                  <CommandItem key={role.id} value={`role-${role.id}`} keywords={[role.name]} onSelect={() => pick(`@${role.name}`)}>
                    <RoleName role={role} />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
