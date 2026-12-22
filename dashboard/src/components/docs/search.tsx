'use client';

import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Shortcut } from '@/components/shortcut';
import { Button } from '@/components/ui/button';
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

export interface SearchEntry {
  title: string;
  about: string;
  /** Also searched, but not shown. */
  topic?: string;
  href: string;
}

export interface SearchGroup {
  label: string;
  entries: SearchEntry[];
}

/** Lowercase and without accents, so `pokedex` finds the Pokédex. */
const simple = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const wordsOf = (text: string) => simple(text).match(/[\p{L}\p{N}]+/gu) ?? [];

/** How well an entry fits, from 0 to 1. Every word has to be in it, and titles count more than what's said about them. */
export function fit({ title, about, topic = '' }: SearchEntry, search: string) {
  const words = wordsOf(search);
  const inTitle = wordsOf(title);
  if (words.join(' ') === inTitle.join(' ')) return 1;
  const fits = words.map((word) => {
    if (inTitle.some((other) => other.startsWith(word))) return 0.9;
    if (simple(title).includes(word)) return 0.6;
    return wordsOf(`${about} ${topic}`).some((other) => other.startsWith(word)) ? 0.3 : 0;
  });
  return fits.includes(0) ? 0 : fits.reduce<number>((sum, value) => sum + value, 0) / (fits.length || 1);
}

/** The entries that fit, with the best ones first. */
const find = (groups: SearchGroup[], search: string) =>
  groups
    .flatMap(({ entries }) => entries)
    .map((entry) => ({ entry, score: fit(entry, search) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ entry }) => entry);

/** Searches the guides, their parts and the commands, also with Ctrl+K. */
export function DocsSearch({ groups, className }: { groups: SearchGroup[]; className?: string }) {
  const t = useTranslations('docs.search');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const router = useRouter();
  const entries = find(groups, search);
  const results = entries.length > 0 ? [{ label: t('results'), entries }] : [];
  const shown = search.trim() ? results : groups;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      setOpen((current) => !current);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <Button variant='outline' onClick={() => setOpen(true)} className={className}>
        <Search />
        {t('button')}
        <Shortcut letter='k' className='ml-auto max-sm:hidden' />
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title={t('button')} description={t('about')} className='sm:max-w-xl'>
        <Command shouldFilter={false}>
          <CommandInput value={search} onValueChange={setSearch} placeholder={t('placeholder')} />
          <CommandEmpty>{t('none')}</CommandEmpty>
          <CommandList>
            {shown.map(({ label, entries }) => (
              <CommandGroup key={label} heading={label}>
                {entries.map(({ title, about, href }) => (
                  <CommandItem
                    key={href}
                    value={href}
                    onSelect={() => {
                      setOpen(false);
                      setSearch('');
                      router.push(href);
                    }}
                  >
                    {/* Phones have no room for both beside each other */}
                    <span className='flex min-w-0 flex-1 gap-x-2 max-sm:flex-col'>
                      <span className='sm:shrink-0'>{title}</span>
                      <span className='truncate text-muted-foreground'>{about}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
