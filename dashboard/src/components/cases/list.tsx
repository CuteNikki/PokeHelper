'use client';

import type { CaseListAnswer, CaseSummary, CaseType, ServerAnswer } from 'bot/api';
import { Search } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { findCases } from '@/app/dashboard/[serverId]/cases/actions';
import { CASE_ICONS, caseStateOf, nameOf } from '@/components/cases/shared';
import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { PageNumbers } from '@/components/page-numbers';
import { ItemList, ItemListSkeleton, ItemRow } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { serverPath } from '@/lib/pages';

/** The filter's value for all of them, which the bot gets as no type. */
const ALL = 'all';
/** How wide the filter is, which fits the longest type with its count. */
const FILTER_WIDTH = 'w-full sm:w-52';
/** How long typing pauses before the search is sent. */
const SEARCH_DELAY = 400;

function Layout({ tools, children }: { tools: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('casesPage');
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

/** A case in a list, which opens its page. */
export function CaseRow({ server, modCase, member, now }: { server: ServerAnswer; modCase: CaseSummary; member: string; now: number }) {
  const t = useTranslations('casesPage');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const date = (time: number) => format.dateTime(time, { dateStyle: 'medium', timeZone });
  const state = caseStateOf(modCase, now);
  const details = [
    date(modCase.createdAt),
    state === 'running' && modCase.expiresAt !== null && t('list.until', { date: date(modCase.expiresAt) }),
    state === 'forGood' && t('states.forGood'),
    modCase.reason ?? t('noReason'),
  ].filter((part) => typeof part === 'string');
  return (
    <ItemRow
      href={serverPath(server.id, `cases/${modCase.id}`)}
      icon={CASE_ICONS[modCase.type]}
      name={t('list.name', { number: modCase.number, member })}
      hint={details.join(' · ')}
      state={{ tone: state === 'running' || state === 'forGood' ? 'bad' : 'idle', label: t(`types.${modCase.type}`) }}
    />
  );
}

/** The server's cases, newest first, a page at a time, which a type and a member can narrow down. Each opens its own page. */
export function CaseListPage({ server, list }: { server: ServerAnswer; list: CaseListAnswer }) {
  const t = useTranslations();
  const [answer, setAnswer] = useState(list);
  const [search, setSearch] = useState(list.search);
  const [isLoading, startLoading] = useTransition();
  // When the page was opened, for whether timeouts and bans still run, as reading the clock while drawing it isn't allowed
  const [now] = useState(() => Date.now());
  const all = Object.values(answer.counts).reduce((sum, count) => sum + count, 0);
  const latest = useRef(0);
  // The type asked for last, which what's typed while its cases load is searched in
  const asked = useRef(list.type);

  function load(type: CaseType | null, text: string, page: number) {
    const ask = ++latest.current;
    asked.current = type;
    startLoading(async () => {
      const result = await findCases(server.id, { type, search: text.trim(), page }).catch(() => ({ error: 'unavailable' }) as const);
      // An older search that comes back after a newer one isn't shown
      if (ask !== latest.current) return;
      if ('error' in result) {
        asked.current = answer.type;
        toast.error(t(`errors.${result.error}`));
      } else setAnswer(result.answer);
    });
  }

  // Searched once typing pauses, from the first page, as the cases on the page shown would be others
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function type(text: string) {
    setSearch(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => load(asked.current, text, 1), SEARCH_DELAY);
  }

  /** Another type, with what's typed, so that isn't searched for again after. */
  function pickType(picked: CaseType | null) {
    clearTimeout(timer.current);
    load(picked, search, 1);
  }

  const filter = answer.type;
  return (
    <Layout
      tools={
        <>
          <InputGroup className='min-w-0 flex-1 basis-48'>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(event) => type(event.target.value)}
              placeholder={t('casesPage.list.search')}
              aria-label={t('casesPage.list.search')}
            />
          </InputGroup>
          <Select value={filter ?? ALL} disabled={isLoading} onValueChange={(value) => pickType(value === ALL ? null : (value as CaseType))}>
            <SelectTrigger aria-label={t('casesPage.list.filter')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('casesPage.list.all', { count: all })}</SelectItem>
              {answer.types.map((option) => (
                <SelectItem key={option} value={option}>
                  {t('casesPage.list.withType', { type: t(`casesPage.types.${option}`), count: answer.counts[option] })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    >
      <div aria-busy={isLoading} className={isLoading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        <ItemList
          count={answer.cases.length}
          none={t(filter || answer.search ? 'casesPage.list.noneFound' : 'casesPage.list.none')}
          footer={
            <div className='flex min-h-8 flex-wrap items-center justify-between gap-2'>
              <p className='text-xs text-muted-foreground tabular-nums'>{t('casesPage.list.total', { count: answer.total })}</p>
              {answer.pages > 1 && (
                <PageNumbers page={answer.page} pages={answer.pages} disabled={isLoading} onPick={(page) => load(filter, answer.search, page)} />
              )}
            </div>
          }
        >
          {answer.cases.map((modCase) => (
            <CaseRow key={modCase.id} server={server} modCase={modCase} member={nameOf(answer.people, modCase.userId)} now={now} />
          ))}
        </ItemList>
      </div>
    </Layout>
  );
}

export function CaseListSkeleton() {
  return (
    <Layout
      tools={
        <>
          <Skeleton className='h-8 min-w-0 flex-1 basis-48 rounded-lg' />
          <Skeleton className={`h-8 rounded-lg ${FILTER_WIDTH}`} />
        </>
      }
    >
      <ItemListSkeleton
        footer={
          <div className='flex min-h-8 items-center'>
            <Skeleton className='h-3 w-24' />
          </div>
        }
      />
    </Layout>
  );
}
