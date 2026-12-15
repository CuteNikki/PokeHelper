import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import type { FeatureState } from 'bot/api';
import { cn } from 'cn';
import Link from 'next/link';

import { Skeleton } from '@/components/ui/skeleton';
import { guideFor, guidePath } from '@/lib/docs';
import { localizeCommand } from '@/lib/reference';
import { type FeaturePage, serverPath } from '@/lib/pages';

/** Whether a feature is used, as a dot and in words, or a skeleton of them while that loads. */
function State({ state }: { state?: FeatureState }) {
  const t = useTranslations('dashboard.state');
  if (!state) return <Skeleton className='h-4 w-9 shrink-0' />;
  const { on, count } = state;
  return (
    <span className='flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground'>
      <span className={cn('size-2 rounded-full', on ? 'bg-discord-green' : 'bg-muted-foreground/40')} />
      {on ? (count ? t('count', { count }) : t('on')) : t('off')}
    </span>
  );
}

const CARD = 'flex h-full gap-3 rounded-2xl border bg-muted/40 p-5';

interface FeatureCardProps {
  page: FeaturePage;
  /** Both are missing while the server loads: then it's the same card, but without a link and with a skeleton for the state. */
  serverId?: string;
  state?: FeatureState;
}

/** A feature of a server, leading to its page here or its guide. */
export function FeatureCard({ serverId, page, state }: FeatureCardProps) {
  const t = useTranslations();
  const locale = useLocale();
  const guide = guideFor(page.feature);
  const content = (
    <>
      <guide.icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring' />
      <span className='grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-1'>
        <span className='flex items-baseline justify-between gap-2'>
          <span className='min-w-0 font-heading text-lg leading-tight font-extrabold wrap-break-word'>{t(`guides.${guide.slug}.title`)}</span>
          <State state={state} />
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
  if (!serverId) return <div className={CARD}>{content}</div>;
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
