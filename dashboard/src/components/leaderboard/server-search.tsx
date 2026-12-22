'use client';

import type { PublicBoard, PublicServersAnswer } from 'bot/api';
import { cn } from 'cn';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Skeleton } from '@/components/ui/skeleton';
import { addressOf, BOARD_PATHS } from '@/lib/leaderboard';

/** How long nobody types before the bot is asked, in milliseconds. */
const PAUSE = 150;
/** How many places are held while the first servers are on their way. */
const PLACEHOLDERS = 6;

interface Found extends PublicServersAnswer {
  search: string;
}

/**
 * Goes to the leaderboard of any server that has one here, found by its name.
 * @param board Which leaderboard to go to, or the server's other one if it doesn't have it.
 */
export function ServerSearch({ board, className }: { board: PublicBoard; className?: string }) {
  const t = useTranslations('leaderboard.search');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  // The last ones stay until the next are there, so the list doesn't flicker while typing
  const [found, setFound] = useState<Found | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(`/api/leaderboard/servers?${new URLSearchParams({ search })}`, { signal: controller.signal });
          if (!response.ok) throw new Error(`The search answered with ${response.status}`);
          setFound({ ...((await response.json()) as PublicServersAnswer), search });
          setHasFailed(false);
        } catch {
          if (!controller.signal.aborted) setHasFailed(true);
        }
      },
      search ? PAUSE : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, search]);

  return (
    <>
      <Button variant='outline' onClick={() => setOpen(true)} className={cn('bg-card font-normal text-muted-foreground', className)}>
        <Search />
        {t('button')}
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title={t('button')} description={t('about')} className='sm:max-w-lg'>
        <Command shouldFilter={false}>
          <CommandInput value={search} onValueChange={setSearch} maxLength={100} placeholder={t('placeholder')} aria-label={t('placeholder')} />
          {/* Always as tall, so the window keeps its size however many are found */}
          <div className='flex h-96 min-h-0 flex-col'>
            {(hasFailed || found) && <CommandEmpty>{t(hasFailed ? 'failed' : 'none')}</CommandEmpty>}
            {!found && !hasFailed && (
              <div aria-hidden className='grid gap-1 p-2 pt-8'>
                {Array.from({ length: PLACEHOLDERS }, (_, index) => (
                  <Skeleton key={index} className='h-12' />
                ))}
              </div>
            )}
            <CommandList className='max-h-full'>
              {found && !hasFailed && found.servers.length > 0 && (
                <CommandGroup heading={found.search.trim() ? t('found', { count: found.total }) : t('biggest')}>
                  {found.servers.map(({ id, name, icon, members, boards, address }) => (
                    <CommandItem
                      key={id}
                      value={id}
                      onSelect={() => {
                        setOpen(false);
                        setSearch('');
                        router.push(BOARD_PATHS[boards.includes(board) ? board : boards[0]](addressOf({ id, address })));
                      }}
                      className='gap-3 py-2'
                    >
                      <ServerIcon name={name} icon={icon} />
                      <span className='grid min-w-0 flex-1'>
                        <span className='truncate font-medium'>{name}</span>
                        <span className='text-xs text-muted-foreground'>{t('members', { count: members })}</span>
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </div>
        </Command>
      </CommandDialog>
    </>
  );
}
