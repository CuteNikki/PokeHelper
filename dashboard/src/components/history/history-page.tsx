'use client';

import type { ChangeEntryInfo, ChangeField, ChangeValue, HistoryAnswer, ServerAnswer } from 'bot/api';
import { ChevronRight, type LucideIcon, Settings, Sparkles, SquareSlash, Users } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { findHistory } from '@/app/dashboard/[serverId]/history/actions';
import { nameOf, useWhen } from '@/components/cases/shared';
import { PageHeader } from '@/components/page-header';
import { PageNumbers } from '@/components/page-numbers';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { guideFor } from '@/lib/docs';
import { FEATURE_GROUPS } from '@/lib/pages';

/** The filters' value for all of them, which the bot gets as none. */
const ALL = 'all';
const FILTER_WIDTH = 'w-full sm:w-52';
/** How many entries the page shows while it loads. */
const LOADING_ENTRIES = 3;

/** The dashboard's page of areas the bot names after its own addresses. */
const AREA_PAGES: Record<string, string> = { messages: 'custom-messages', 'ticket-types': 'tickets' };
/** Where pages keep the names of their settings, for fields the bot has no name for. */
const PAGE_TEXTS: Record<string, string> = {
  leveling: 'levelingPage',
  counting: 'countingPage',
  'role-menus': 'roleMenusPage',
  tickets: 'ticketsPage',
  'ticket-types': 'ticketsPage',
  giveaways: 'giveawaysPage',
};

/** The name and icon of a page of settings, as the sidebar shows it. */
function useArea() {
  const t = useTranslations();
  return (area: string): { name: string; icon: LucideIcon } => {
    if (area === 'commands') return { name: t('commandsPage.title'), icon: SquareSlash };
    if (area === 'role-tools') return { name: t('guides.role-tools.title'), icon: Users };
    if (area === 'bot-look') return { name: t('guides.bot-look.title'), icon: Sparkles };
    const path = AREA_PAGES[area] ?? (area.startsWith('leveling-') ? 'leveling' : area);
    const page = FEATURE_GROUPS.flatMap(({ pages }) => pages).find((entry) => entry.path === path);
    if (!page) return { name: area, icon: Settings };
    const { slug, icon } = guideFor(page.feature);
    if (area === 'leveling-messages') return { name: t('levelingMessagesPage.title'), icon };
    if (area === 'leveling-rounds') return { name: t('roundsPage.title'), icon };
    return { name: page.card ? t(`dashboard.cards.${page.card.name}.title`) : t(`guides.${slug}.title`), icon: page.card?.icon ?? icon };
  };
}

/** A setting's code name spelled out, like Max lives for maxLives, for the few no text names. */
const spelledOut = (key: string) => {
  const words = (key.split('.').at(-1) ?? key).replace(/Ids?$/, '').replace(/(?<=[a-z])(?=[A-Z])/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
};

/** The name of a changed setting: the bot's, in the page's language, or the page's own, or its code name spelled out. */
function useFieldName() {
  const locale = useLocale();
  const t = useTranslations('historyPage.fields');
  const all = useTranslations();
  type Key = Parameters<typeof t>[0];
  type AnyKey = Parameters<typeof all>[0];
  return (area: string, field: ChangeField) => {
    if (field.label) return locale === 'de' ? field.label.de : field.label.en;
    const own = `${area}.${field.key}` as Key;
    if (t.has(own)) return t(own);
    const common = `common.${field.key.split('.').at(-1)}` as Key;
    if (t.has(common)) return t(common);
    const page = PAGE_TEXTS[area] && (`${PAGE_TEXTS[area]}.settings.${field.key}.label` as AnyKey);
    if (page && all.has(page)) return all(page);
    return spelledOut(field.key);
  };
}

/** What identifies a value in a list, to tell what was added and what was taken out. */
const idOf = (value: ChangeValue) => ('id' in value ? value.id : JSON.stringify(value));

function Value({ value, allChannelsId }: { value: ChangeValue; allChannelsId: string }) {
  const t = useTranslations('historyPage.values');
  const format = useFormatter();
  const muted = (text: string) => <span className='text-muted-foreground italic'>{text}</span>;
  switch (value.kind) {
    case 'none':
      return muted(t('none'));
    case 'bool':
      return <>{t(value.value ? 'on' : 'off')}</>;
    case 'number':
      return <span className='tabular-nums'>{format.number(value.value)}</span>;
    case 'text':
      return <span className='wrap-anywhere'>&quot;{value.value}&quot;</span>;
    case 'channel':
      if (value.id === allChannelsId) return <>{t('allChannels')}</>;
      return value.name === null ? muted(t('unknown')) : <span className='wrap-anywhere'>#{value.name}</span>;
    case 'role':
      return value.name === null ? muted(t('unknown')) : <span className='wrap-anywhere'>{value.name.startsWith('@') ? value.name : `@${value.name}`}</span>;
    case 'user':
      return value.name === null ? muted(t('unknown')) : <span className='wrap-anywhere'>{value.name}</span>;
    case 'list':
      return value.items.length === 0 ? (
        muted(t('none'))
      ) : (
        <>
          {value.items.map((item, index) => (
            <span key={`${idOf(item)}-${index}`}>
              {index > 0 && ', '}
              <Value value={item} allChannelsId={allChannelsId} />
            </span>
          ))}
        </>
      );
    case 'count':
      return <>{t('count', { count: value.value })}</>;
    case 'other':
      return muted(t('changed'));
  }
}

/** What a setting was and what it is now. For lists, what was added and taken out, as the rest stayed. */
function Change({ field, allChannelsId }: { field: ChangeField; allChannelsId: string }) {
  const t = useTranslations('historyPage.values');
  const { before, after } = field;
  if (before.kind === 'list' && after.kind === 'list') {
    const had = new Set(before.items.map(idOf));
    const has = new Set(after.items.map(idOf));
    const added = after.items.filter((item) => !had.has(idOf(item)));
    const removed = before.items.filter((item) => !has.has(idOf(item)));
    return (
      <span className='grid gap-0.5'>
        {added.length > 0 && (
          <span>
            <span className='text-added'>{t('added')}</span> <Value value={{ kind: 'list', items: added }} allChannelsId={allChannelsId} />
          </span>
        )}
        {removed.length > 0 && (
          <span>
            <span className='text-destructive'>{t('removed')}</span> <Value value={{ kind: 'list', items: removed }} allChannelsId={allChannelsId} />
          </span>
        )}
        {added.length === 0 && removed.length === 0 && <span className='text-muted-foreground italic'>{t('reordered')}</span>}
      </span>
    );
  }
  // Something too big to show that changed but kept its size, like a message's parts, only says that it changed
  const isSameCount = before.kind === 'count' && after.kind === 'count' && before.value === after.value;
  if ((before.kind === 'other' && after.kind === 'other') || isSameCount) return <Value value={{ kind: 'other' }} allChannelsId={allChannelsId} />;
  return (
    <span className='inline-flex flex-wrap items-center gap-x-1.5'>
      <span className='text-muted-foreground'>
        <Value value={before} allChannelsId={allChannelsId} />
      </span>
      <ChevronRight aria-label={t('to')} className='size-3.5 shrink-0 text-muted-foreground' />
      <Value value={after} allChannelsId={allChannelsId} />
    </span>
  );
}

interface EntryProps {
  entry: ChangeEntryInfo;
  answer: HistoryAnswer;
  server: ServerAnswer;
  /** Without what each setting was and became, like on the overview. */
  compact?: boolean;
}

/** Who changed what and when, and unless it's compact, each setting before and after. */
export function Entry({ entry, answer, server, compact }: EntryProps) {
  const t = useTranslations('historyPage');
  const when = useWhen();
  const areaOf = useArea();
  const fieldName = useFieldName();
  const person = answer.people.find((entry_) => entry_.id === entry.userId);
  const { name: area, icon: Icon } = areaOf(entry.area);
  const allChannelsId = (BigInt(server.id) - BigInt(1)).toString();
  const bold = (chunks: React.ReactNode) => <span className='font-medium text-foreground'>{chunks}</span>;
  return (
    <li className='grid grid-cols-1 gap-2 p-3 text-sm'>
      <div className='flex min-w-0 items-center gap-2'>
        {person ? (
          // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
          <img src={person.avatar} alt='' className='size-6 shrink-0 rounded-full' />
        ) : (
          <span className='size-6 shrink-0 rounded-full bg-muted' />
        )}
        {/* Where there's no room for both, like on a phone, when goes under the name */}
        <span className='flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3'>
          <span className='min-w-0 truncate font-medium'>{nameOf(answer.people, entry.userId)}</span>
          <span className='text-xs text-muted-foreground'>
            {t(`sources.${entry.source}`)} · {when(entry.createdAt)}
          </span>
        </span>
      </div>
      <p className='flex min-w-0 items-start gap-2 text-muted-foreground'>
        <Icon aria-hidden className='mt-0.5 size-4 shrink-0' />
        <span className='min-w-0 wrap-anywhere'>
          {entry.item === null
            ? t.rich(`actions.${entry.action}.plain`, { area, b: bold })
            : t.rich(`actions.${entry.action}.item`, { area, item: entry.item, b: bold })}
        </span>
      </p>
      {!compact && entry.fields.length > 0 && (
        <dl className='grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-lg bg-muted/40 p-2.5 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]'>
          {entry.fields.map((field) => (
            <div key={field.key} className='grid grid-cols-subgrid gap-y-0.5 sm:col-span-2'>
              <dt className='text-muted-foreground'>{fieldName(entry.area, field)}</dt>
              <dd className='min-w-0'>
                <Change field={field} allChannelsId={allChannelsId} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

function Layout({ tools, children }: { tools: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('historyPage');
  return (
    <>
      <PageHeader title={t('title')} />
      <div className={SETTINGS_PAGE}>
        <Section title={t('list.title')} hint={t('list.hint')}>
          <div className='flex flex-wrap gap-2'>{tools}</div>
          {children}
        </Section>
      </div>
    </>
  );
}

/** Who changed what on the server in the last 90 days, newest first, a page at a time, which a page and a person can narrow down. */
export function HistoryPage({ server, loaded }: { server: ServerAnswer; loaded: HistoryAnswer }) {
  const t = useTranslations();
  const areaOf = useArea();
  const [answer, setAnswer] = useState(loaded);
  const [isLoading, startLoading] = useTransition();
  const latest = useRef(0);

  function load(area: string | null, user: string | null, page: number) {
    const asked = ++latest.current;
    startLoading(async () => {
      const result = await findHistory(server.id, { area, user, page }).catch(() => ({ error: 'unavailable' }) as const);
      // An older choice that comes back after a newer one isn't shown
      if (asked !== latest.current) return;
      if ('error' in result) toast.error(t(`errors.${result.error}`));
      else setAnswer(result.answer);
    });
  }

  const areas = answer.areas.map((area) => ({ area, name: areaOf(area).name })).toSorted((a, b) => a.name.localeCompare(b.name));
  return (
    <Layout
      tools={
        <>
          <Select value={answer.area ?? ALL} disabled={isLoading} onValueChange={(value) => load(value === ALL ? null : value, answer.userId, 1)}>
            <SelectTrigger aria-label={t('historyPage.list.area')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('historyPage.list.allAreas')}</SelectItem>
              {areas.map(({ area, name }) => (
                <SelectItem key={area} value={area}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={answer.userId ?? ALL} disabled={isLoading} onValueChange={(value) => load(answer.area, value === ALL ? null : value, 1)}>
            <SelectTrigger aria-label={t('historyPage.list.person')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('historyPage.list.everyone')}</SelectItem>
              {answer.people.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    >
      <div aria-busy={isLoading} className={isLoading ? 'grid grid-cols-1 gap-2 opacity-60 transition-opacity' : 'grid grid-cols-1 gap-2 transition-opacity'}>
        {answer.entries.length > 0 ? (
          <ul className='grid grid-cols-1 divide-y rounded-xl border'>
            {answer.entries.map((entry) => (
              <Entry key={entry.id} entry={entry} answer={answer} server={server} />
            ))}
          </ul>
        ) : (
          <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
            {t(answer.area || answer.userId ? 'historyPage.list.noneFound' : 'historyPage.list.none')}
          </p>
        )}
        {answer.pages > 1 && (
          <div className='flex justify-end'>
            <PageNumbers page={answer.page} pages={answer.pages} disabled={isLoading} onPick={(page) => load(answer.area, answer.userId, page)} />
          </div>
        )}
      </div>
    </Layout>
  );
}

export function HistorySkeleton() {
  return (
    <Layout
      tools={
        <>
          <Skeleton className={`h-8 rounded-lg ${FILTER_WIDTH}`} />
          <Skeleton className={`h-8 rounded-lg ${FILTER_WIDTH}`} />
        </>
      }
    >
      <ul className='grid grid-cols-1 divide-y rounded-xl border'>
        {Array.from({ length: LOADING_ENTRIES }, (_, index) => (
          <li key={index} className='grid grid-cols-1 gap-2 p-3 text-sm'>
            <div className='flex items-center gap-2'>
              <Skeleton className='size-6 shrink-0 rounded-full' />
              <span className='flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3'>
                <span className='flex h-5 items-center'>
                  <Skeleton className='h-4 w-28' />
                </span>
                <span className='flex h-4 items-center'>
                  <Skeleton className='h-3 w-40' />
                </span>
              </span>
            </div>
            <div className='flex h-5 items-center gap-2'>
              <Skeleton className='size-4 shrink-0' />
              <Skeleton className='h-4 w-48 max-w-full' />
            </div>
          </li>
        ))}
      </ul>
    </Layout>
  );
}
