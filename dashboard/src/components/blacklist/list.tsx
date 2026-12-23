'use client';

import type { BlacklistAnswer, BlacklistState } from 'bot/api';
import { Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { findEntries } from '@/app/dashboard/admin/blacklist/actions';
import { NewEntryDialog } from '@/components/blacklist/new-entry-dialog';
import { EntryRow } from '@/components/blacklist/shared';
import { PageHeader } from '@/components/page-header';
import { PageNumbers } from '@/components/page-numbers';
import { ItemList, ItemListSkeleton } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useClock } from '@/hooks/use-clock';
import { useErrorText } from '@/hooks/use-error-text';

/** The filter's value for all of them, which the bot gets as no state. */
const ALL = 'all';
const STATES: BlacklistState[] = ['active', 'appeals', 'over'];
const FILTER_WIDTH = 'w-full sm:w-52';
/** How long typing pauses before the search is sent. */
const SEARCH_DELAY = 400;

function Layout({ action, tools, children }: { action: React.ReactNode; tools: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('blacklistPage');
  return (
    <>
      <PageHeader title={t('title')} />
      <div className={SETTINGS_PAGE}>
        <Section title={t('list.title')} hint={t('list.hint')} action={action}>
          <div className='flex flex-wrap gap-2'>{tools}</div>
          {children}
        </Section>
      </div>
    </>
  );
}

/** Every time someone or a server was put on the blacklist, newest first, a page at a time. Each opens its own page. */
export function BlacklistPage({ blacklist }: { blacklist: BlacklistAnswer }) {
  const t = useTranslations('blacklistPage.list');
  const errorOf = useErrorText();
  const [answer, setAnswer] = useState(blacklist);
  const [search, setSearch] = useState(blacklist.search);
  const [isLoading, startLoading] = useTransition();
  const now = useClock();
  const latest = useRef(0);
  // The state asked for last, which what's typed while its entries load is searched in
  const asked = useRef(blacklist.state);

  function load(state: BlacklistState | null, text: string, page: number) {
    const ask = ++latest.current;
    asked.current = state;
    startLoading(async () => {
      const result = await findEntries({ state, search: text.trim(), page }).catch(() => ({ error: 'unavailable' }) as const);
      // An older search that comes back after a newer one isn't shown
      if (ask !== latest.current) return;
      if ('error' in result) {
        asked.current = answer.state;
        toast.error(errorOf(result.error));
      } else setAnswer(result.answer);
    });
  }

  // Searched once typing pauses, from the first page, as the entries on the page shown would be others
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function type(text: string) {
    setSearch(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => load(asked.current, text, 1), SEARCH_DELAY);
  }

  /** Another state, with what's typed, so that isn't searched for again after. */
  function pickState(picked: BlacklistState | null) {
    clearTimeout(timer.current);
    load(picked, search, 1);
  }

  return (
    <Layout
      action={<NewEntryDialog limits={answer.limits} />}
      tools={
        <>
          <InputGroup className='min-w-0 flex-1 basis-48'>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput value={search} onChange={(event) => type(event.target.value)} placeholder={t('search')} aria-label={t('search')} />
          </InputGroup>
          <Select value={answer.state ?? ALL} disabled={isLoading} onValueChange={(value) => pickState(value === ALL ? null : (value as BlacklistState))}>
            <SelectTrigger aria-label={t('filter')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('all', { count: answer.counts.active + answer.counts.over })}</SelectItem>
              {STATES.map((state) => (
                <SelectItem key={state} value={state}>
                  {t(state, { count: answer.counts[state] })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    >
      <div aria-busy={isLoading} className={isLoading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        <ItemList
          count={answer.entries.length}
          none={t(answer.state || answer.search ? 'noneFound' : 'none')}
          footer={
            <div className='flex min-h-8 flex-wrap items-center justify-between gap-2'>
              <p className='text-xs text-muted-foreground tabular-nums'>{t('total', { count: answer.total })}</p>
              {answer.pages > 1 && (
                <PageNumbers page={answer.page} pages={answer.pages} disabled={isLoading} onPick={(page) => load(answer.state, answer.search, page)} />
              )}
            </div>
          }
        >
          {answer.entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} people={answer.people} now={now} />
          ))}
        </ItemList>
      </div>
    </Layout>
  );
}

export function BlacklistSkeleton() {
  const t = useTranslations('blacklistPage');
  return (
    <Layout
      action={
        <Button variant='outline' className='shrink-0' disabled>
          <Plus />
          {t('new.button')}
        </Button>
      }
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
