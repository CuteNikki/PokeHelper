import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, BookOpen, Trophy } from 'lucide-react';
import type { FeatureState } from 'bot/api';
import { cn } from 'cn';
import Link from 'next/link';

import { FeatureSwitch } from '@/components/feature-switch';
import { Skeleton } from '@/components/ui/skeleton';
import { guideFor, guidePath } from '@/lib/docs';
import { countingPath, leaderboardPath } from '@/lib/leaderboard';
import { localizeCommand } from '@/lib/reference';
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

/** The server's leaderboards on the website, by the card they're linked from. */
const LEADERBOARDS: Partial<Record<string, (serverId: string) => string>> = { leveling: leaderboardPath, counting: countingPath };

/** What can be done with a card, above the link that covers all of it. */
const LINK = 'flex items-center gap-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
/** Makes a link cover its card, so clicking anywhere on it works. */
const COVER = 'outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50';

/** A feature of a server: whether it's on, and the ways to its page here and to its guide. */
export function FeatureCard({ serverId, page, state }: FeatureCardProps) {
  const t = useTranslations();
  const locale = useLocale();
  const guide = guideFor(page.feature);
  const name = page.card ? t(`dashboard.cards.${page.card.name}.title`) : t(`guides.${guide.slug}.title`);
  const Icon = page.card?.icon ?? guide.icon;
  const isSetUp = !state || state.enabled !== null || Boolean(state.count);
  const leaderboard = serverId && state?.hasLeaderboard ? LEADERBOARDS[cardOf(page)]?.(serverId) : undefined;
  const change = (
    <>
      {t(isSetUp ? 'dashboard.change' : 'dashboard.setUp')} <ArrowRight className='size-3.5' />
    </>
  );
  const docs = (
    <>
      <BookOpen className='size-3.5' /> {t('dashboard.docs')}
    </>
  );
  return (
    <div className={cn('relative flex h-full gap-3 rounded-2xl border bg-muted/40 p-5', serverId && 'lift')}>
      <Icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring' />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex items-start justify-between gap-2'>
          <h4 className='min-w-0 font-heading text-lg leading-tight font-extrabold wrap-break-word'>{name}</h4>
          <div className='relative z-10 flex h-6 shrink-0 items-center gap-2 text-xs text-muted-foreground'>
            <State serverId={serverId} page={page} state={state} name={name} />
          </div>
        </div>
        <p className='text-sm text-muted-foreground'>{page.card ? t(`dashboard.cards.${page.card.name}.about`) : t(`guides.${guide.slug}.about`)}</p>
        {!page.path && (
          <p className='mt-1 text-sm text-muted-foreground'>
            {t('dashboard.inDiscord')} <code className='font-mono text-xs text-foreground'>{localizeCommand(page.command, locale)}</code>
          </p>
        )}
        {leaderboard && (
          <p className='mt-1 text-sm'>
            <Link
              href={leaderboard}
              prefetch={false}
              aria-label={t('dashboard.leaderboardOf', { name })}
              className={cn(LINK, 'relative z-10 inline-flex text-muted-foreground transition-colors hover:text-foreground')}
            >
              <Trophy className='size-3.5' /> {t('dashboard.leaderboard')}
            </Link>
          </p>
        )}
        {/* At the bottom, so they line up with the ones of the cards beside it */}
        <div className='mt-auto flex items-center justify-between gap-4 pt-2 text-sm font-medium'>
          {page.path &&
            (serverId ? (
              <Link
                href={serverPath(serverId, page.path)}
                prefetch={false}
                aria-label={t(isSetUp ? 'dashboard.changeFeature' : 'dashboard.setUpFeature', { name })}
                className={cn(LINK, COVER, 'text-primary dark:text-ring')}
              >
                {change}
              </Link>
            ) : (
              <span className={cn(LINK, 'text-primary dark:text-ring')}>{change}</span>
            ))}
          {serverId ? (
            <Link
              href={guidePath(guide.slug)}
              prefetch={false}
              aria-label={t('dashboard.docsOf', { name })}
              className={cn(LINK, 'text-muted-foreground transition-colors hover:text-foreground', page.path ? 'relative z-10' : COVER)}
            >
              {docs}
            </Link>
          ) : (
            <span className={cn(LINK, 'text-muted-foreground')}>{docs}</span>
          )}
        </div>
      </div>
    </div>
  );
}
