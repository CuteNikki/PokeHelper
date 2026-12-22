import { useTranslations } from 'next-intl';
import type { FeatureState } from 'bot/api';
import { cn } from 'cn';
import Link from 'next/link';

import { FeatureSwitch } from '@/components/feature-switch';
import { Skeleton } from '@/components/ui/skeleton';
import { guideFor } from '@/lib/docs';
import { cardOf, type FeaturePage, serverPath } from '@/lib/pages';

interface FeatureCardProps {
  page: FeaturePage;
  /** Both are missing while the server loads: then it's the same card, but without links and with a skeleton for the switch. */
  serverId?: string;
  state?: FeatureState;
}

/** Turns a feature on or off, with a skeleton of the switch while it loads. There's none while there's nothing to turn on yet. */
function State({ serverId, page, state, name }: FeatureCardProps & { name: string }) {
  const t = useTranslations('dashboard.state');
  if (!serverId || !state) return <Skeleton className='h-[1.15rem] w-8 rounded-full' />;
  const { enabled, count } = state;
  if (enabled !== null) {
    return (
      <FeatureSwitch serverId={serverId} feature={cardOf(page)} enabled={enabled} name={name} count={count === null ? undefined : t('active', { count })} />
    );
  }
  // What needs more than a switch, like a channel or a first menu, says so instead
  return count ? t('saved', { count }) : t('notSetUp');
}

/** Makes a link cover its card, so clicking anywhere on it works. */
const COVER = 'outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring';

/** A group's cards, by the room there is beside the sidebar, so a long name like Social-Benachrichtigungen has some too. */
export const FEATURE_GRID = 'mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 @2xl:grid-cols-2 @min-[60rem]:grid-cols-3';

/** A feature of a server on one line: its name, which opens its page, and whether it's on. */
export function FeatureCard({ serverId, page, state }: FeatureCardProps) {
  const t = useTranslations();
  const guide = guideFor(page.feature);
  const name = page.card ? t(`dashboard.cards.${page.card.name}.title`) : t(`guides.${guide.slug}.title`);
  const Icon = page.card?.icon ?? guide.icon;
  const isSetUp = !state || state.enabled !== null || Boolean(state.count);
  const title = 'min-w-0 flex-1 font-heading leading-tight font-extrabold wrap-break-word hyphens-auto';
  return (
    <div className={cn('relative flex h-full min-h-14 items-center gap-3 rounded-xl border bg-muted/40 px-4 py-3', serverId && page.path && 'lift')}>
      <Icon aria-hidden className='size-5 shrink-0 text-primary dark:text-ring' />
      {serverId && page.path ? (
        <Link
          href={serverPath(serverId, page.path)}
          prefetch={false}
          aria-label={t(isSetUp ? 'dashboard.changeFeature' : 'dashboard.setUpFeature', { name })}
          className={cn(title, COVER)}
        >
          {name}
        </Link>
      ) : (
        <span className={title}>{name}</span>
      )}
      <div className='relative z-10 flex h-6 shrink-0 items-center gap-2 text-xs text-muted-foreground'>
        <State serverId={serverId} page={page} state={state} name={name} />
      </div>
    </div>
  );
}
