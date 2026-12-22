'use client';

import type { ServerAnswer, ServerChannel } from 'bot/api';
import { Folder, Hash, type LucideIcon, Megaphone, MessagesSquare, Plus, Radio, Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';

import { RoleName } from '@/components/editor/role-name';
import { searchByName } from '@/components/search-select';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** What settings are picked for: the server's channels, with their categories, or its roles. */
export type TargetKind = 'channel' | 'role';

export const CHANNEL_ICONS: Record<ServerChannel['kind'], LucideIcon> = {
  text: Hash,
  announcement: Megaphone,
  voice: Volume2,
  stage: Radio,
  forum: MessagesSquare,
};

function Named({ icon: Icon, name }: { icon: LucideIcon; name: string }) {
  return (
    <span className='flex min-w-0 items-center gap-2'>
      <Icon className='size-4 shrink-0 text-muted-foreground' />
      <span className='truncate'>{name}</span>
    </span>
  );
}

/** The name of a channel, category or role by its ID, or that it's deleted. */
export function useTargetText(kind: TargetKind, server: ServerAnswer) {
  const t = useTranslations('pickers');
  return (id: string) => {
    if (kind === 'role') return server.roles.find((entry) => entry.id === id)?.name ?? t('deletedRole');
    return [...server.channels, ...server.categories].find((entry) => entry.id === id)?.name ?? t('deletedChannel');
  };
}

/** A channel, category or role by its ID, like Discord lists it. */
export function TargetName({ kind, id, server }: { kind: TargetKind; id: string; server: ServerAnswer }) {
  const t = useTranslations('pickers');
  if (kind === 'role') {
    const role = server.roles.find((entry) => entry.id === id);
    return role ? <RoleName role={role} /> : <span className='truncate text-muted-foreground italic'>{t('deletedRole')}</span>;
  }
  const channel = server.channels.find((entry) => entry.id === id);
  if (channel) return <Named icon={CHANNEL_ICONS[channel.kind]} name={channel.name} />;
  const category = server.categories.find((entry) => entry.id === id);
  if (category) return <Named icon={Folder} name={category.name} />;
  return <span className='truncate text-muted-foreground italic'>{t('deletedChannel')}</span>;
}

interface TargetPickerProps {
  kind: TargetKind;
  server: ServerAnswer;
  /** The IDs of what's picked already. */
  picked: string[];
  /** The most that can be picked. */
  max: number;
  /** Whether only roles that can be given are offered. */
  givable?: boolean;
  /** What's offered first, which isn't a role or channel of its own, like everyone. */
  special?: { id: string; name: string; label: React.ReactNode }[];
  /** Whether every channel is offered, also stages and those the bot can't see, and categories only group them. */
  everyChannel?: boolean;
  /** Pick or unpick one. */
  onToggle: (id: string) => void;
}

/** A button that opens a searchable list of the server's channels or roles, to pick several in a row. */
export function TargetPicker({ kind, server, picked, max, givable = false, special = [], everyChannel = false, onToggle }: TargetPickerProps) {
  const t = useTranslations('pickers');
  const isFull = picked.length >= max;
  const item = (id: string, name: string, className?: string, label: React.ReactNode = <TargetName kind={kind} id={id} server={server} />) => (
    <CommandItem
      key={id}
      value={id}
      keywords={[name]}
      data-checked={picked.includes(id)}
      disabled={isFull && !picked.includes(id)}
      className={className}
      onSelect={() => onToggle(id)}
    >
      {label}
    </CommandItem>
  );

  const roles = server.roles.filter((role) => !givable || role.canGive || picked.includes(role.id));
  // The bot's settings don't take stages, and it doesn't see what happens in channels it has no access to
  const channels = server.channels.filter((channel) => everyChannel || (channel.kind !== 'stage' && channel.canView) || picked.includes(channel.id));
  const groups = [{ id: null, name: '' }, ...server.categories].map((category) => ({
    category,
    channels: channels.filter((channel) => channel.categoryId === category.id),
  }));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type='button' variant='outline' size='sm' className='w-fit'>
          <Plus />
          {t(kind === 'role' ? 'addRole' : 'addChannel')}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t(kind === 'role' ? 'addRole' : 'addChannel')} align='start' className='w-72 gap-0 p-0'>
        <Command filter={searchByName}>
          <CommandInput placeholder={t(kind === 'role' ? 'searchRole' : everyChannel ? 'searchTextChannel' : 'searchChannel')} />
          <CommandList>
            <CommandEmpty>{t('none')}</CommandEmpty>
            {special.length > 0 && <CommandGroup>{special.map((entry) => item(entry.id, entry.name, undefined, entry.label))}</CommandGroup>}
            {kind === 'role' ? (
              <CommandGroup>{roles.map((role) => item(role.id, role.name))}</CommandGroup>
            ) : (
              groups.map(({ category, channels: list }) =>
                category.id === null && list.length === 0 ? null : (
                  <CommandGroup key={category.id} heading={everyChannel ? category.name : undefined}>
                    {category.id !== null && !everyChannel && item(category.id, category.name, 'font-medium')}
                    {list.map((channel) => item(channel.id, channel.name, cn(category.id !== null && !everyChannel && 'pl-6')))}
                  </CommandGroup>
                ),
              )
            )}
          </CommandList>
          {/* Said where it's noticed: the rest of the list can't be picked anymore */}
          {isFull && (
            <>
              <CommandSeparator />
              <p className='px-2 pt-2 pb-1 text-xs text-muted-foreground'>{t('full', { max })}</p>
            </>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
