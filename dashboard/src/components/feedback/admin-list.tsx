'use client';

import type { AdminFeedbackAnswer, FeedbackKind, FeedbackState } from 'bot/api';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { findFeedback } from '@/app/dashboard/admin/feedback/actions';
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, FeedbackRow } from '@/components/feedback/shared';
import { PageHeader } from '@/components/page-header';
import { PageNumbers } from '@/components/page-numbers';
import { ItemList, ItemListSkeleton } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useFilteredList } from '@/hooks/use-filtered-list';
import { feedbackPath } from '@/lib/pages';

/** The filters' value for all of them, which the bot gets as none. */
const ALL = 'all';
const STATES: FeedbackState[] = ['waiting', ...FEEDBACK_STATUSES];
const FILTER_WIDTH = 'min-w-0 flex-1 sm:w-48 sm:flex-none';

function Layout({ tools, children }: { tools: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('feedbackPage');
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

/** Every bug report and feature request, newest first, a page at a time. Each opens its own page. */
export function AdminFeedbackPage({ feedback }: { feedback: AdminFeedbackAnswer }) {
  const t = useTranslations('feedbackPage');
  const { answer, search, isLoading, type, pick, turnTo } = useFilteredList({
    loaded: feedback,
    filterOf: ({ kind, state }) => ({ kind, state }),
    find: (filter, text, page) => findFeedback({ ...filter, search: text, page }),
  });
  const { kind, state, counts } = answer;
  // An accepted bug is called something else than an accepted request, so without a kind it's both
  const nameOf = (each: FeedbackState) =>
    each === 'waiting'
      ? t('waiting')
      : kind
        ? t(`statuses.${kind}.${each}`)
        : [...new Set(FEEDBACK_KINDS.map((one) => t(`statuses.${one}.${each}`)))].join(' / ');

  return (
    <Layout
      tools={
        <>
          <InputGroup className='min-w-0 basis-full'>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput value={search} onChange={(event) => type(event.target.value)} placeholder={t('list.search')} aria-label={t('list.search')} />
          </InputGroup>
          <Select value={kind ?? ALL} disabled={isLoading} onValueChange={(value) => pick({ kind: value === ALL ? null : (value as FeedbackKind), state })}>
            <SelectTrigger aria-label={t('type')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('list.allKinds')}</SelectItem>
              {FEEDBACK_KINDS.map((each) => (
                <SelectItem key={each} value={each}>
                  {t(`list.kinds.${each}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={state ?? ALL} disabled={isLoading} onValueChange={(value) => pick({ kind, state: value === ALL ? null : (value as FeedbackState) })}>
            <SelectTrigger aria-label={t('status')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('list.all', { count: FEEDBACK_STATUSES.reduce((sum, each) => sum + counts[each], 0) })}</SelectItem>
              {STATES.map((each) => (
                <SelectItem key={each} value={each}>
                  {t('list.state', { name: nameOf(each), count: counts[each] })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    >
      <div aria-busy={isLoading} className={isLoading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        <ItemList
          count={answer.items.length}
          none={t(kind || state || answer.search ? 'list.noneFound' : 'list.none')}
          footer={
            <div className='flex min-h-8 flex-wrap items-center justify-between gap-2'>
              <p className='text-xs text-muted-foreground tabular-nums'>{t('list.total', { count: answer.total })}</p>
              {answer.pages > 1 && <PageNumbers page={answer.page} pages={answer.pages} disabled={isLoading} onPick={turnTo} />}
            </div>
          }
        >
          {answer.items.map((item) => (
            <FeedbackRow
              key={item.id}
              item={item}
              href={feedbackPath(item.id)}
              author={answer.people.find((person) => person.id === item.authorId)?.name ?? item.authorId}
              isWaiting={item.isWaiting}
            />
          ))}
        </ItemList>
      </div>
    </Layout>
  );
}

export function AdminFeedbackSkeleton() {
  return (
    <div aria-busy>
      <Layout
        tools={
          <>
            <Skeleton className='h-8 basis-full rounded-lg' />
            <Skeleton className={`h-8 rounded-lg ${FILTER_WIDTH}`} />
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
    </div>
  );
}
