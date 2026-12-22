'use client';

import { cn } from 'cn';
import { ArrowLeft, ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { fit } from '@/components/docs/search';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import type { CatalogGroup } from '@/lib/catalog';
import { numberOf } from '@/lib/dex';
import { guideOf, guidePath, type GuideSlug } from '@/lib/docs';

export interface DexEntry {
  slug: GuideSlug;
  group: CatalogGroup;
  commands: { name: string; about: string }[];
  /** What it looks like, or null for the few without a picture. */
  preview: React.ReactNode;
}

interface DexProps {
  entries: DexEntry[];
  /** The bot's own entry, which is open first. */
  intro: React.ReactNode;
}

/** How many commands an entry lists. Its guide has all of them. */
const COMMANDS = 5;

/** The lowest width with room for the entry beside the list, Tailwind's lg. */
const WIDE = '(width >= 64rem)';

function Preview({ entry: { slug, preview } }: { entry: DexEntry }) {
  const t = useTranslations();
  const { icon: Icon } = guideOf(slug);
  return (
    <figure className='grid min-w-0 grid-cols-1 content-center rounded-xl bg-canvas p-4 sm:p-6'>
      {preview ? (
        <div className='max-h-112 overflow-x-clip overflow-y-auto rounded-lg shadow-lg shadow-black/30'>{preview}</div>
      ) : (
        <Icon className='mx-auto my-12 size-24 stroke-[1.25] text-sun' />
      )}
      <figcaption className='sr-only'>{`${t('designs.dex.looks')}: ${t(`guides.${slug}.title`)}`}</figcaption>
    </figure>
  );
}

/** Everything about one feature: what it is, what it looks like and its commands. */
function Entry({
  heading: Heading,
  entry,
  before,
  after,
  onOpen,
}: {
  /** The page's title beside the list, but not over it, where the page still has its own. */
  heading: 'h1' | 'h2';
  entry: DexEntry;
  before?: DexEntry;
  after?: DexEntry;
  onOpen: (entry: DexEntry) => void;
}) {
  const t = useTranslations();
  const tDex = useTranslations('designs.dex');
  const { slug, group, commands } = entry;
  const Subheading = Heading === 'h1' ? 'h2' : 'h3';
  const neighbors = [
    { neighbor: before, label: tDex('previous'), Arrow: ArrowLeft },
    { neighbor: after, label: tDex('next'), Arrow: ArrowRight },
  ];
  return (
    <article className='flex min-h-full flex-col gap-8 p-5 sm:p-8 xl:p-12'>
      <header>
        <p className='flex items-center gap-3 text-sm text-muted-foreground'>
          <span className='font-mono text-foreground'>{tDex('number', { number: numberOf(slug) ?? '' })}</span>
          {t(`docs.groups.${group}`)}
        </p>
        <Heading className='mt-2 font-heading text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl xl:text-6xl'>
          {t(`guides.${slug}.title`)}
        </Heading>
        <p className='mt-3 text-lg text-pretty text-muted-foreground sm:text-xl'>{t(`guides.${slug}.about`)}.</p>
      </header>

      <div className='grid flex-1 grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]'>
        <Preview entry={entry} />
        <div>
          <Subheading className='font-heading text-lg font-semibold'>{tDex('commands')}</Subheading>
          <ul className='mt-2 divide-y border-y'>
            {commands.slice(0, COMMANDS).map(({ name, about }) => (
              <li key={name} className='py-2.5'>
                <p className='font-mono text-sm font-medium wrap-break-word'>{name}</p>
                <p className='mt-0.5 text-sm text-pretty text-muted-foreground'>{about}</p>
              </li>
            ))}
          </ul>
          <Button asChild size='lg' className='mt-5 h-11 px-5 text-base'>
            <Link href={guidePath(slug)}>
              {t('common.readGuide')} <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </div>

      <nav className='flex justify-between gap-3 border-t pt-4'>
        {neighbors.map(({ neighbor, label, Arrow }, index) =>
          neighbor ? (
            <Button
              key={label}
              variant='ghost'
              size='lg'
              aria-label={`${label}: ${t(`guides.${neighbor.slug}.title`)}`}
              onClick={() => onOpen(neighbor)}
              className={cn('min-w-0 shrink', index === 1 && 'ml-auto flex-row-reverse')}
            >
              <Arrow />
              <span className='truncate'>{t(`guides.${neighbor.slug}.title`)}</span>
            </Button>
          ) : null,
        )}
      </nav>
    </article>
  );
}

/** Every feature as an entry to look up: a list to search and go through with the arrow keys, and the open one beside it. */
export function Dex({ entries, intro }: DexProps) {
  const t = useTranslations();
  const tDex = useTranslations('designs.dex');
  const [search, setSearch] = useState('');
  /** None is the bot's own entry. */
  const [slug, setSlug] = useState<GuideSlug>();
  const [isSheetOpen, setSheetOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);

  const found = search.trim()
    ? entries.filter(
        (entry) =>
          fit(
            {
              title: t(`guides.${entry.slug}.title`),
              about: t(`guides.${entry.slug}.about`),
              topic: entry.commands.map(({ name, about }) => `${name} ${about}`).join(' '),
              href: '',
            },
            search,
          ) > 0,
      )
    : entries;
  const index = entries.findIndex((entry) => entry.slug === slug);
  const open = index === -1 ? undefined : entries[index];

  const show = (entry: DexEntry | undefined) => {
    setSlug(entry?.slug);
    // In the address, so it can be shared, without a step for each one to go back through
    history.replaceState(null, '', entry ? `#${entry.slug}` : location.pathname);
    pane.current?.scrollTo({ top: 0 });
    if (!entry || !list.current) return;
    // Only the list, as scrollIntoView would move the page too
    const row = list.current.querySelector<HTMLElement>(`[data-entry='${entry.slug}']`);
    if (!row) return;
    const above = row.offsetTop - list.current.scrollTop;
    if (above < 0 || above + row.offsetHeight > list.current.clientHeight) {
      list.current.scrollTo({ top: row.offsetTop - list.current.clientHeight / 2 });
    }
  };

  // The one in the address, and Ctrl+K for the search
  useEffect(() => {
    const onHash = () => {
      const asked = entries.find((entry) => `#${entry.slug}` === location.hash);
      if (!asked) return;
      setSlug(asked.slug);
      if (!matchMedia(WIDE).matches) setSheetOpen(true);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    const frame = requestAnimationFrame(onHash);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [entries]);

  const step = (by: 1 | -1) => {
    const at = found.findIndex((entry) => entry.slug === slug);
    // Up from the first one is the bot's own entry
    if (by === -1 && at === 0 && !search) return show(undefined);
    const next = found[at === -1 ? 0 : Math.min(Math.max(at + by, 0), found.length - 1)];
    if (next) show(next);
  };

  const entryAs = (heading: 'h1' | 'h2') =>
    open && <Entry heading={heading} entry={open} before={entries[index - 1]} after={entries[index + 1]} onOpen={show} />;

  return (
    <div data-wide-page className='grid grid-cols-1 lg:h-[calc(100svh-3.5rem)] lg:grid-cols-[22rem_minmax(0,1fr)]'>
      <div
        className='flex min-h-0 flex-col lg:border-r'
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          if (!matchMedia(WIDE).matches) return;
          event.preventDefault();
          step(event.key === 'ArrowDown' ? 1 : -1);
        }}
      >
        <div className='border-b p-3 max-lg:sticky max-lg:top-14 max-lg:z-10 max-lg:bg-background'>
          <label className='relative block'>
            <Search aria-hidden className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              ref={input}
              type='search'
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={tDex('search')}
              placeholder={tDex('search')}
              autoComplete='off'
              className='h-11 pl-9.5'
            />
          </label>
          <p className='mt-2 flex items-center justify-between px-1 text-xs text-muted-foreground'>
            <span role='status'>{tDex('count', { count: found.length })}</span>
            <span aria-hidden className='flex items-center gap-1.5 max-lg:hidden'>
              <KbdGroup>
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
              </KbdGroup>
              {tDex('keys')}
            </span>
          </p>
        </div>

        <div ref={list} role='group' aria-label={tDex('list')} className='relative min-h-0 flex-1 lg:overflow-y-auto lg:overscroll-contain'>
          {found.length === 0 && <p className='p-6 text-center text-muted-foreground'>{tDex('none')}</p>}
          <ul>
            {found.map((item) => {
              const { icon: Icon } = guideOf(item.slug);
              return (
                <li key={item.slug} className='border-b'>
                  <button
                    type='button'
                    data-entry={item.slug}
                    aria-current={item.slug === slug ? 'true' : undefined}
                    onClick={() => {
                      show(item);
                      if (!matchMedia(WIDE).matches) setSheetOpen(true);
                    }}
                    className='group flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset lg:aria-[current]:bg-sun lg:aria-[current]:text-sun-foreground'
                  >
                    <span className='w-7 shrink-0 font-mono text-xs text-muted-foreground lg:group-aria-[current]:text-sun-foreground'>
                      {numberOf(item.slug)}
                    </span>
                    <span className='min-w-0 flex-1'>
                      <span className='block font-medium'>{t(`guides.${item.slug}.title`)}</span>
                      <span className='block text-sm text-pretty text-muted-foreground lg:hidden'>{t(`guides.${item.slug}.about`)}</span>
                    </span>
                    <Icon className='size-4.5 shrink-0 text-muted-foreground lg:group-aria-[current]:text-sun-foreground' />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* On small screens only the bot's own entry, above the list, as the others open over it */}
      <div ref={pane} className='min-w-0 max-lg:order-first max-lg:border-b lg:overflow-y-auto lg:overscroll-contain'>
        <div className={cn('h-full', open && 'lg:hidden')}>{intro}</div>
        {open && (
          <div key={slug} className='h-full animate-fade [animation-duration:0.2s] motion-reduce:animate-none max-lg:hidden'>
            {entryAs('h1')}
          </div>
        )}
      </div>

      <Sheet open={isSheetOpen && Boolean(open)} onOpenChange={setSheetOpen}>
        <SheetContent
          side='bottom'
          aria-describedby={undefined}
          // The entry from its start, rather than the first thing to press in it
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
          }}
          className='h-[90svh] gap-0 overflow-y-auto rounded-t-2xl text-base outline-none lg:hidden'
        >
          <SheetTitle className='sr-only'>{open && t(`guides.${open.slug}.title`)}</SheetTitle>
          {entryAs('h2')}
        </SheetContent>
      </Sheet>
    </div>
  );
}
