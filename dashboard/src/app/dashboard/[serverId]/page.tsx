import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { ArrowRight } from 'lucide-react';
import type { FeatureState } from 'bot/api';
import { cn } from 'cn';
import type { Metadata } from 'next';
import Link from 'next/link';

import { PageHeader } from '@/components/page-header';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { ServerIcon } from '@/components/server-icon';
import { fetchFeatures } from '@/lib/bot';
import { guideFor, guidePath } from '@/lib/docs';
import { localizeCommand } from '@/lib/reference';
import { order } from '@/lib/order';
import { FEATURE_GROUPS, type FeaturePage, serverPath } from '@/lib/pages';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('dashboard');
  return { title: t('overview') };
}

/** Whether a feature is used, as a dot and in words. */
function State({ on, count }: FeatureState) {
  const t = useTranslations('dashboard.state');
  return (
    <span className='flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground'>
      <span className={cn('size-2 rounded-full', on ? 'bg-discord-green' : 'bg-muted-foreground/40')} />
      {on ? (count ? t('count', { count }) : t('on')) : t('off')}
    </span>
  );
}

const CARD = 'flex h-full gap-3 rounded-2xl border bg-muted/40 p-5';

function FeatureCard({ serverId, page, state }: { serverId: string; page: FeaturePage; state: FeatureState }) {
  const t = useTranslations();
  const locale = useLocale();
  const guide = guideFor(page.feature);
  const content = (
    <>
      <guide.icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring' />
      <span className='grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-1'>
        <span className='flex items-baseline justify-between gap-2'>
          <span className='min-w-0 font-heading text-lg leading-tight font-extrabold wrap-break-word'>{t(`guides.${guide.slug}.title`)}</span>
          <State {...state} />
        </span>
        <span className='text-sm text-muted-foreground'>{t(`guides.${guide.slug}.about`)}</span>
        {page.path ? (
          <span className='mt-2 flex items-center gap-1 text-sm font-medium text-primary dark:text-ring'>
            {t('dashboard.change')} <ArrowRight className='size-3.5' />
          </span>
        ) : (
          <span className='mt-2 text-sm text-muted-foreground'>
            {t('dashboard.inDiscord')} <code className='font-mono text-xs text-foreground'>{localizeCommand(page.command, locale)}</code>
          </span>
        )}
      </span>
    </>
  );
  return (
    <Link
      href={page.path ? serverPath(serverId, page.path) : guidePath(guide.slug)}
      prefetch={false}
      className={cn(CARD, 'lift outline-none focus-visible:ring-3 focus-visible:ring-ring/50')}
    >
      {content}
    </Link>
  );
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const t = await getTranslations();
  const [server, features] = await Promise.all([getServer(serverId), orNotFound(fetchFeatures(user.id, serverId))]);

  return (
    <>
      <PageHeader title={t('dashboard.overview')} />
      <div className='mx-auto w-full max-w-5xl p-4 md:py-8'>
        <div className='relative isolate flex reveal-load items-center gap-5 rounded-3xl border p-6 sm:min-h-44 sm:p-8 sm:pr-48'>
          <Landscape banner />
          <ServerIcon name={server.name} icon={server.icon} className='size-16 rounded-2xl text-xl sm:size-20' />
          <div className='min-w-0'>
            <h2 className='truncate font-heading text-2xl leading-tight font-black tracking-tight sm:text-4xl'>{server.name}</h2>
            <p className='mt-1 text-foreground/75'>
              {[
                t('common.members', { count: server.members }),
                t('common.channels', { count: server.channels.length }),
                t('common.roles', { count: server.roles.length }),
              ].join(', ')}
            </p>
          </div>
          <PeekingMascot className='absolute right-10 bottom-0 max-sm:hidden' />
        </div>
        {FEATURE_GROUPS.map((group, index) => (
          <section key={group.label} className='mt-10 reveal-load' style={order(index + 1)}>
            <h3 className='font-heading text-2xl font-extrabold'>{t(`dashboard.groups.${group.label}`)}</h3>
            <ul className='mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3'>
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
