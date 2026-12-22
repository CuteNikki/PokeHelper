'use client';

import { cn } from 'cn';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SELECT_TRIGGER } from '@/components/ui/select';

/** Finds a command's items by the names in their keywords, not by their values, which are IDs that only tell them apart. */
export const searchByName = (_value: string, search: string, names?: string[]) =>
  Number(names?.some((name) => name.toLowerCase().includes(search.trim().toLowerCase())) ?? false);

export interface SearchOption {
  value: string;
  /** What it's found by, and shown as if it has no label. */
  name: string;
  label?: React.ReactNode;
  disabled?: boolean;
}

export interface SearchGroup {
  /** Tells the groups apart. */
  id: string;
  title?: string;
  options: SearchOption[];
}

interface SearchSelectProps {
  id: string;
  /** The value of the picked option. One that's gone, like a deleted role, shows the placeholder, as it has no name anymore. */
  value: string;
  groups: SearchGroup[];
  placeholder: string;
  /** What the search field says. */
  searchLabel: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: string) => void;
}

/** A select with a search field, for lists as long as a server's channels or roles. It looks like the plain one. */
export function SearchSelect({ id, value, groups, placeholder, searchLabel, disabled, className, onChange }: SearchSelectProps) {
  const t = useTranslations('pickers');
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const picked = groups.flatMap(({ options }) => options).find((option) => option.value === value);

  function pick(option: SearchOption) {
    onChange(option.value);
    setIsOpen(false);
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type='button'
          role='combobox'
          aria-expanded={isOpen}
          aria-controls={listId}
          disabled={disabled}
          className={cn(SELECT_TRIGGER, 'h-8', className)}
        >
          <span className={cn('flex min-w-0 items-center gap-1.5', !picked && 'text-muted-foreground')}>
            {picked ? (picked.label ?? <span className='truncate'>{picked.name}</span>) : placeholder}
          </span>
          <ChevronDown className='text-muted-foreground' />
        </button>
      </PopoverTrigger>
      <PopoverContent id={listId} aria-label={searchLabel} align='end' className='w-72 max-w-(--radix-popover-content-available-width) gap-0 p-0'>
        {/* Starts at what's picked, like a plain select */}
        <Command filter={searchByName} defaultValue={picked?.value}>
          <CommandInput placeholder={searchLabel} aria-label={searchLabel} />
          <CommandList>
            <CommandEmpty>{t('none')}</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.id} heading={group.title} className='**:[[cmdk-group-heading]]:uppercase'>
                {group.options.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.value}
                    keywords={[option.name]}
                    disabled={option.disabled}
                    data-checked={option.value === value}
                    onSelect={() => pick(option)}
                  >
                    {option.label ?? <span className='truncate'>{option.name}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
