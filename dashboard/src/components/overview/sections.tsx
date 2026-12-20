'use client';

import type { CaseListAnswer, FeaturesAnswer, HistoryAnswer, InsightsAnswer, OverviewAnswer, ServerAnswer } from 'bot/api';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';

import { CaseRow } from '@/components/cases/list';
import { nameOf } from '@/components/cases/shared';
import { Entry } from '@/components/history/history-page';
import { ItemList, ItemRow } from '@/components/settings/item-list';
import { Section } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';
import { guideFor } from '@/lib/docs';
import { changeOf, METRICS } from '@/lib/insights';
import { cardOf, FEATURE_GROUPS, type FeaturePage, serverPath } from '@/lib/pages';

/** How many of the latest cases and changes the overview lists. */
export const LATEST = 5;

/** A link beside a section's title to the page with all of it. */
function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className='flex items-center gap-1 rounded-sm text-sm font-medium text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-ring'
    >
      {label} <ArrowRight aria-hidden className='size-3.5' />
    </Link>
  );
}

interface AttentionRow {
  page: FeaturePage;
  href: string;
  hint: string;
  /** How many are waiting. */
  label: string;
  external?: boolean;
}

/** What's waiting for staff, and features that are turned on but do nothing, as all of their things are off. */
export function Attention({ server, waiting, features }: { server: ServerAnswer; waiting: OverviewAnswer; features: FeaturesAnswer }) {
  const t = useTranslations();
  const tAttention = useTranslations('overview.attention');
  const pages = FEATURE_GROUPS.flatMap((group) => group.pages);
  const pageOf = (feature: FeaturePage['feature']) => pages.find((page) => page.feature === feature);
  const rows: AttentionRow[] = [];
  const suggestions = pageOf('suggestions');
  if (suggestions && waiting.pendingSuggestions > 0) {
    rows.push({
      page: suggestions,
      href: `${serverPath(server.id, suggestions.path)}?status=pending`,
      hint: tAttention('suggestions'),
      label: tAttention('suggestionsCount', { count: waiting.pendingSuggestions }),
    });
  }
  // They're answered in Discord, so it opens the one waiting longest there
  const tickets = pageOf('tickets');
  if (tickets && waiting.oldestTicketChannelId) {
    rows.push({
      page: tickets,
      href: `https://discord.com/channels/${server.id}/${waiting.oldestTicketChannelId}`,
      external: true,
      hint: tAttention('tickets'),
      label: tAttention('ticketsCount', { count: waiting.unclaimedTickets }),
    });
  }
  const giveaways = pageOf('giveaways');
  if (giveaways && waiting.giveawayDrafts > 0) {
    rows.push({
      page: giveaways,
      href: serverPath(server.id, giveaways.path),
      hint: tAttention('drafts'),
      label: tAttention('draftsCount', { count: waiting.giveawayDrafts }),
    });
  }
  // Turned on, but with each of its things turned off, so it does nothing
  for (const page of pages) {
    const { enabled, on } = features[cardOf(page)];
    if (enabled && !on) rows.push({ page, href: serverPath(server.id, page.path), hint: tAttention('allOff'), label: tAttention('allOffState') });
  }

  return (
    <Section title={tAttention('title')} hint={tAttention('hint')}>
      <ItemList count={rows.length} none={tAttention('none')} footer={false}>
        {rows.map(({ page, href, hint, label, external }) => (
          <ItemRow
            key={href}
            href={href}
            external={external}
            icon={page.card?.icon ?? guideFor(page.feature).icon}
            name={page.card ? t(`dashboard.cards.${page.card.name}.title`) : t(`guides.${guideFor(page.feature).slug}.title`)}
            hint={hint}
            state={{ tone: 'open', label }}
          />
        ))}
      </ItemList>
    </Section>
  );
}

/** The totals of the last 7 days, each with how much it changed from the 7 days before. */
export function Glance({ server, insights }: { server: ServerAnswer; insights: InsightsAnswer }) {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <Section
      title={t('overview.glance.title')}
      hint={t('overview.glance.hint')}
      action={<SeeAll href={serverPath(server.id, 'insights')} label={t('insights.title')} />}
    >
      <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
        {METRICS.map((key) => {
          const change = changeOf(insights, key);
          const Arrow = change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;
          return (
            <div key={key} className='grid gap-1 rounded-xl border p-3'>
              <span className='text-sm text-muted-foreground'>{t(`insights.metrics.${key}.label`)}</span>
              <span className='font-heading text-2xl font-extrabold tabular-nums'>{format.number(insights.totals[key])}</span>
              <span className='flex min-h-[1lh] items-center gap-1 text-xs text-muted-foreground tabular-nums'>
                {change !== null && (
                  <>
                    <Arrow aria-hidden className='size-3.5' />
                    {t('insights.change', {
                      change: format.number(Math.abs(change), { style: 'percent', maximumFractionDigits: 0 }),
                      direction: change < 0 ? 'down' : 'up',
                    })}
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/** The latest cases, which only those who can moderate members see. */
export function LatestCases({ server, list }: { server: ServerAnswer; list: CaseListAnswer }) {
  const t = useTranslations();
  // When the page was opened, for whether timeouts and bans still run, as reading the clock while drawing it isn't allowed
  const [now] = useState(() => Date.now());
  return (
    <Section title={t('overview.cases')} action={<SeeAll href={serverPath(server.id, 'cases')} label={t('overview.seeAll')} />}>
      <ItemList
        count={list.cases.length}
        none={t('casesPage.list.none')}
        // With none, the note says so already
        footer={list.total > 0 && <p className='text-right text-xs text-muted-foreground tabular-nums'>{t('casesPage.list.total', { count: list.total })}</p>}
      >
        {list.cases.slice(0, LATEST).map((modCase) => (
          <CaseRow key={modCase.id} server={server} modCase={modCase} member={nameOf(list.people, modCase.userId)} now={now} />
        ))}
      </ItemList>
    </Section>
  );
}

/** The latest changes, without what each setting was and became, which the history page shows. */
export function LatestChanges({ server, history }: { server: ServerAnswer; history: HistoryAnswer }) {
  const t = useTranslations();
  return (
    <Section title={t('overview.changes')} action={<SeeAll href={serverPath(server.id, 'history')} label={t('overview.seeAll')} />}>
      {history.entries.length > 0 ? (
        <ul className='grid grid-cols-1 divide-y rounded-xl border'>
          {history.entries.slice(0, LATEST).map((entry) => (
            <Entry key={entry.id} entry={entry} answer={history} server={server} compact />
          ))}
        </ul>
      ) : (
        <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>{t('historyPage.list.none')}</p>
      )}
    </Section>
  );
}

/** The sections while the overview loads: the titles are there, the counts and lists come with the bot's answers. */
export function SectionsSkeleton() {
  const t = useTranslations();
  const seeAll = (label: string) => (
    <span className='flex items-center gap-1 text-sm font-medium text-primary dark:text-ring'>
      {label} <ArrowRight aria-hidden className='size-3.5' />
    </span>
  );
  const items = (count: number) => (
    <ul className='grid grid-cols-1 divide-y rounded-xl border'>
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className='flex items-center gap-3 p-3'>
          <Skeleton className='size-5 shrink-0' />
          <span className='grid flex-1'>
            <span className='flex h-5 items-center'>
              <Skeleton className='h-4 w-32 max-w-full' />
            </span>
            <span className='flex h-4 items-center'>
              <Skeleton className='h-3 w-44 max-w-full' />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <Section title={t('overview.attention.title')} hint={t('overview.attention.hint')}>
        {items(1)}
      </Section>
      <Section title={t('overview.glance.title')} hint={t('overview.glance.hint')} action={seeAll(t('insights.title'))}>
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
          {METRICS.map((key) => (
            <div key={key} className='grid gap-1 rounded-xl border p-3'>
              <span className='text-sm text-muted-foreground'>{t(`insights.metrics.${key}.label`)}</span>
              <span className='flex h-8 items-center'>
                <Skeleton className='h-6 w-12' />
              </span>
              <span className='min-h-[1lh] text-xs' />
            </div>
          ))}
        </div>
      </Section>
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        <Section title={t('overview.cases')} action={seeAll(t('overview.seeAll'))}>
          <div className='grid grid-cols-1 gap-2'>
            {items(LATEST)}
            <Skeleton className='ml-auto h-4 w-12' />
          </div>
        </Section>
        <Section title={t('overview.changes')} action={seeAll(t('overview.seeAll'))}>
          <ul className='grid grid-cols-1 divide-y rounded-xl border'>
            {Array.from({ length: LATEST }, (_, index) => (
              <li key={index} className='grid grid-cols-1 gap-2 p-3'>
                <span className='flex items-center gap-2'>
                  <Skeleton className='size-6 shrink-0 rounded-full' />
                  <Skeleton className='h-4 w-28' />
                </span>
                <span className='flex h-5 items-center gap-2'>
                  <Skeleton className='size-4 shrink-0' />
                  <Skeleton className='h-3.5 w-48 max-w-full' />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}
