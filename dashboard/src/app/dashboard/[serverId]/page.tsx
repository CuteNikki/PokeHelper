import { ArrowRight } from 'lucide-react';
import type { FeatureState } from 'bot/api';
import { cn } from 'cn';
import type { Metadata } from 'next';
import Link from 'next/link';

import { PageHeader } from '@/components/page-header';
import { Landscape } from '@/components/scene/landscape';
import { LivelyMascot } from '@/components/scene/lively-mascot';
import { ServerIcon } from '@/components/server-icon';
import { fetchFeatures } from '@/lib/bot';
import { countOf, membersOf } from '@/lib/format';
import { order } from '@/lib/order';
import { FEATURE_GROUPS, type FeaturePage, serverPath } from '@/lib/pages';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Overview' };

/** Whether a feature is used, as a dot and in words. */
function State({ on, count }: FeatureState) {
  return (
    <span className='flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground'>
      <span className={cn('size-2 rounded-full', on ? 'bg-discord-green' : 'bg-muted-foreground/40')} />
      {on ? 'On' : 'Off'}
      {on && count !== null && count > 0 && ` (${count})`}
    </span>
  );
}

const CARD = 'flex h-full gap-3 rounded-2xl border bg-muted/40 p-5';

function FeatureCard({ serverId, page, state }: { serverId: string; page: FeaturePage; state: FeatureState }) {
  const content = (
    <>
      <page.icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring' />
      <span className='grid min-w-0 flex-1 content-start gap-1'>
        <span className='flex items-center justify-between gap-2'>
          <span className='truncate font-heading text-lg leading-tight font-extrabold'>{page.name}</span>
          <State {...state} />
        </span>
        <span className='text-sm text-muted-foreground'>{page.description}</span>
        {page.path ? (
          <span className='mt-2 flex items-center gap-1 text-sm font-medium text-primary dark:text-ring'>
            Change <ArrowRight className='size-3.5' />
          </span>
        ) : (
          <span className='mt-2 text-sm text-muted-foreground'>
            In Discord: <code className='font-mono text-xs text-foreground'>{page.command}</code>
          </span>
        )}
      </span>
    </>
  );
  if (!page.path) return <div className={CARD}>{content}</div>;
  return (
    <Link href={serverPath(serverId, page.path)} prefetch={false} className={cn(CARD, 'lift outline-none focus-visible:ring-3 focus-visible:ring-ring/50')}>
      {content}
    </Link>
  );
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, features] = await Promise.all([getServer(serverId), orNotFound(fetchFeatures(user.id, serverId))]);

  return (
    <>
      <PageHeader title='Overview' />
      <div className='mx-auto w-full max-w-5xl p-4 md:py-8'>
        <div className='relative isolate flex reveal-load items-center gap-5 rounded-3xl border p-6 sm:min-h-44 sm:p-8 sm:pr-48'>
          <Landscape banner />
          <ServerIcon name={server.name} icon={server.icon} className='size-16 rounded-2xl text-xl sm:size-20' />
          <div className='min-w-0'>
            <h2 className='truncate font-heading text-2xl leading-tight font-black tracking-tight sm:text-4xl'>{server.name}</h2>
            <p className='mt-1 text-foreground/75'>
              {[membersOf(server), countOf(server.channels.length, 'channel'), countOf(server.roles.length, 'role')].join(', ')}
            </p>
          </div>
          {/* Cut off at the bottom of the banner, as it stands in it */}
          <div className='absolute right-8 bottom-0 h-40 w-36 overflow-hidden max-sm:hidden'>
            <LivelyMascot className='absolute top-6 w-full animate-peek cursor-pointer motion-reduce:animate-none' />
          </div>
        </div>
        {FEATURE_GROUPS.map((group, index) => (
          <section key={group.label} className='mt-10 reveal-load' style={order(index + 1)}>
            <h3 className='font-heading text-2xl font-extrabold'>{group.label}</h3>
            <ul className='mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
              {group.pages.map((page) => (
                <li key={page.feature}>
                  <FeatureCard serverId={serverId} page={page} state={features[page.feature]} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
