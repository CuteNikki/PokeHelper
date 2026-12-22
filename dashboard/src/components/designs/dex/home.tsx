import { connection } from 'next/server';
import { useTranslations } from 'next-intl';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Dex, type DexEntry } from '@/components/designs/dex/dex';
import { commandsOf } from '@/components/designs/dex/entries';
import { previewOf } from '@/components/designs/previews';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchHome } from '@/lib/bot';
import { FEATURES } from '@/lib/docs';
import type { MenuCommand } from '@/lib/reference';
import Link from 'next/link';

const STATS = ['servers', 'members', 'commands', 'uses'] as const;

/** The bot's numbers, like a Pokémon's stats. Without an answer they stay empty, so nothing moves. */
function StatList({ values }: { values?: Record<(typeof STATS)[number], React.ReactNode> }) {
  const t = useTranslations('home.showcase.stats');
  return (
    <dl className='grid grid-cols-2 border-t border-l sm:grid-cols-4'>
      {STATS.map((key) => (
        <div key={key} className='border-r border-b p-4 sm:p-5'>
          <dt className='text-sm text-muted-foreground'>{t(key)}</dt>
          <dd className='mt-1 font-heading text-3xl font-bold tabular-nums sm:text-4xl'>{values?.[key] ?? '-'}</dd>
        </div>
      ))}
    </dl>
  );
}

async function Stats() {
  // Asked on every visit, never while building
  await connection();
  const [home, format] = await Promise.all([fetchHome(), getFormatter()]);
  if (!home) return <StatList />;
  const compact = (value: number) => format.number(value, { notation: 'compact' });
  return (
    <StatList
      values={{
        servers: compact(home.servers),
        members: compact(home.members),
        commands: compact(home.usage.total.commands),
        uses: compact(home.usage.total.interactions),
      }}
    />
  );
}

/** The bot as the first entry, which says what this is and has the way to add it. */
function Intro() {
  const t = useTranslations();
  const waiting = <Skeleton className='inline-block h-[0.8em] w-[2.5ch] align-middle' />;
  return (
    <article className='flex min-h-full flex-col justify-between'>
      <div className='relative flex flex-1 flex-col justify-center overflow-clip bg-canvas px-5 pt-10 pb-10 text-white sm:px-8 xl:px-12 xl:pb-14'>
        <p className='flex items-center gap-3 text-sm text-white/80'>
          <span className='font-mono text-sun'>{t('designs.dex.number', { number: '000' })}</span>
          {t('designs.dex.intro.category')}
        </p>
        <h1 className='mt-3 font-heading text-5xl leading-none font-bold tracking-tight sm:text-7xl xl:text-8xl'>Poke Helper</h1>
        <p className='mt-5 max-w-xl text-lg text-pretty text-white/85 sm:text-xl'>{t('designs.dex.intro.text')}</p>
        <div className='mt-8 flex flex-wrap gap-3'>
          <Button asChild className='h-12 bg-sun px-6 text-base text-sun-foreground hover:bg-sun/90'>
            <a href='/invite'>{t('common.addToDiscord')}</a>
          </Button>
          <Button asChild variant='ghost' className='h-12 px-6 text-base text-white hover:bg-white/10 hover:text-white dark:hover:bg-white/10'>
            <Link href='/docs/getting-started'>{t('guides.getting-started.title')}</Link>
          </Button>
        </div>
        <PeekingMascot className='absolute right-8 bottom-0 w-52 max-xl:hidden 2xl:right-16 2xl:w-96' />
      </div>
      <div className='p-5 sm:p-8 xl:px-12'>
        <Suspense fallback={<StatList values={{ servers: waiting, members: waiting, commands: waiting, uses: waiting }} />}>
          <Stats />
        </Suspense>
      </div>
    </article>
  );
}

/** The home page of the Dex design: every feature to look up, with the bot as its first entry. */
export async function DexHome() {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const entries: DexEntry[] = await Promise.all(
    FEATURES.flatMap(({ label, guides }) =>
      guides.map(async ({ slug }) => ({
        slug,
        group: label as DexEntry['group'],
        commands: (await commandsOf(slug, locale)).flatMap(({ id, name, kind, description, subcommands }) =>
          kind === 'slash'
            ? [
                { name: `/${name}`, about: description ?? '' },
                // Also what it can do, so a search for "hug" finds the actions
                ...subcommands.map((subcommand) => ({ name: `/${name} ${subcommand.name}`, about: subcommand.description })),
              ]
            : [{ name: [t(`docs.targets.${kind}`), 'Apps', name].join(' > '), about: t(`docs.menus.${id as MenuCommand}`) }],
        ),
        preview: previewOf(slug, t(`guides.${slug}.title`)),
      })),
    ),
  );
  return (
    <>
      <DiscordFonts />
      <Dex entries={entries} intro={<Intro />} />
    </>
  );
}
