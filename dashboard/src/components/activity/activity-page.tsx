'use client';

import type { ActivityAnswer, ActivitySort, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { ChevronRight, Search } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { findActivity } from '@/app/dashboard/[serverId]/leveling/activity/actions';
import { MemberPicture, Results, TimeTools, Totals, TotalsSkeleton, useVoiceTime } from '@/components/activity/shared';
import { INSIGHTS_PAGE } from '@/components/insights/insights-page';
import { PageHeader } from '@/components/page-header';
import { PageNumbers } from '@/components/page-numbers';
import { Section } from '@/components/settings/section';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useActivity } from '@/hooks/use-activity';
import { ACTIVITY_PATH, queryOf, timeOf } from '@/lib/activity';
import { serverPath } from '@/lib/pages';

const SORTS: ActivitySort[] = ['xp', 'messages', 'counted', 'voice'];
/** How wide the sorting is, which fits its longest text. */
const SORT_WIDTH = 'w-full sm:w-52';
/** How long typing pauses before the search is sent. */
const SEARCH_DELAY = 400;
/** The columns of the list, which phones have under the name instead. */
const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 md:grid-cols-[minmax(0,1fr)_repeat(4,6rem)_1rem]';
const LIST = 'divide-y overflow-hidden rounded-xl border';
/** How many members the list shows while it loads. */
const LOADING_MEMBERS = 5;

/** What the columns are, which each row says itself on phones and for screen readers. */
function ColumnNames() {
  const t = useTranslations('activityPage');
  return (
    <div aria-hidden className={cn(COLUMNS, 'px-3 pb-2 text-right text-xs text-muted-foreground max-md:hidden')}>
      <span className='text-left'>{t('members.member')}</span>
      <span>{t('metrics.messages.label')}</span>
      <span>{t('metrics.counted.label')}</span>
      <span>{t('members.voice')}</span>
      <span>{t('metrics.xp.label')}</span>
      <span />
    </div>
  );
}

function MemberRow({ href, member, name, picture }: { href: string; member: ActivityAnswer['members'][number]; name: string; picture?: string }) {
  const t = useTranslations('activityPage');
  const format = useFormatter();
  const voiceTime = useVoiceTime();
  const { rank, messages, counted, voice, xp } = member;
  return (
    <li>
      <a
        href={href}
        className={cn(
          COLUMNS,
          'p-3 text-right text-sm tabular-nums transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        )}
      >
        <span className='flex min-w-0 items-center gap-3 text-left'>
          <span className='min-w-6 shrink-0 text-center text-muted-foreground'>{format.number(rank)}</span>
          <MemberPicture src={picture} />
          <span className='grid min-w-0'>
            <span className='truncate font-medium'>{name}</span>
            <span className='truncate text-xs text-muted-foreground md:sr-only'>{t('members.ofMessages', { counted, messages })}</span>
            {voice > 0 && <span className='truncate text-xs text-muted-foreground md:sr-only'>{t('members.inVoice', { time: voiceTime(voice) })}</span>}
          </span>
        </span>
        <span aria-hidden className='max-md:hidden'>
          {format.number(messages)}
        </span>
        <span aria-hidden className='max-md:hidden'>
          {format.number(counted)}
        </span>
        <span aria-hidden className='text-muted-foreground max-md:hidden'>
          {voice > 0 ? voiceTime(voice) : '-'}
        </span>
        <span className='font-medium'>
          <span className='md:sr-only'>{t('members.xp', { xp })}</span>
          <span aria-hidden className='max-md:hidden'>
            {format.number(xp)}
          </span>
        </span>
        <ChevronRight aria-hidden className='size-4 text-muted-foreground max-md:hidden' />
      </a>
    </li>
  );
}

/** What a server's members did over a time: together, what became of their messages, and who did the most. */
export function ActivityPage({ server, activity }: { server: ServerAnswer; activity: ActivityAnswer }) {
  const t = useTranslations('activityPage');
  const { answer, isLoading, load } = useActivity(activity, (query) => findActivity(server.id, query));
  const [search, setSearch] = useState(activity.search);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // What was asked for last, which the next change goes on from while its answer is on the way
  const asked = useRef<Record<string, string | number>>({ ...timeOf(activity), sort: activity.sort, search: activity.search });

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Another time, order, search or page. All but another page start at the first again. */
  function ask(changes: Record<string, string | number>) {
    // A search that's still being typed goes on after other changes
    if ('search' in changes) clearTimeout(timer.current);
    const isTime = 'range' in changes || 'from' in changes;
    const { sort, search: text } = asked.current;
    asked.current = { ...(isTime ? { sort, search: text } : asked.current), page: 1, ...changes };
    load(queryOf(asked.current));
  }

  // Searched once typing pauses
  function type(text: string) {
    setSearch(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => ask({ search: text.trim() }), SEARCH_DELAY);
  }

  const personOf = (userId: string) => answer.people.find(({ id }) => id === userId);
  const memberPath = (userId: string) => `${serverPath(server.id, `${ACTIVITY_PATH}/${userId}`)}?${queryOf(timeOf(answer))}`;
  return (
    <>
      <PageHeader title={t('title')} back={{ href: serverPath(server.id, 'leveling'), label: t('back') }} />
      <div aria-busy={isLoading} className={cn(INSIGHTS_PAGE, 'transition-opacity', isLoading && 'opacity-60')}>
        <TimeTools time={answer} disabled={isLoading} onPick={ask} />
        <Section title={t('together.title')} hint={t('together.hint')}>
          <Totals time={answer} />
        </Section>
        <Results time={answer} />
        <MembersSection
          tools={
            <>
              <InputGroup className='min-w-0 flex-1 basis-48'>
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  value={search}
                  placeholder={t('members.search')}
                  aria-label={t('members.search')}
                  onChange={(event) => type(event.target.value)}
                />
              </InputGroup>
              <Select value={answer.sort} disabled={isLoading} onValueChange={(sort) => ask({ sort, search: search.trim() })}>
                <SelectTrigger aria-label={t('members.sort')} className={SORT_WIDTH}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORTS.map((sort) => (
                    <SelectItem key={sort} value={sort}>
                      {t(`members.sorts.${sort}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          }
          footer={
            <>
              <p className='text-xs text-muted-foreground tabular-nums'>{t('members.total', { count: answer.total })}</p>
              {answer.pages > 1 && <PageNumbers page={answer.page} pages={answer.pages} disabled={isLoading} onPick={(page) => ask({ page })} />}
            </>
          }
        >
          {answer.members.length > 0 ? (
            <ul className={LIST}>
              {answer.members.map((member) => (
                <MemberRow
                  key={member.userId}
                  href={memberPath(member.userId)}
                  member={member}
                  name={personOf(member.userId)?.name ?? t('unknownMember')}
                  picture={personOf(member.userId)?.avatar}
                />
              ))}
            </ul>
          ) : (
            <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
              {t(answer.search ? 'members.noneFound' : 'members.none')}
            </p>
          )}
        </MembersSection>
      </div>
    </>
  );
}

function MembersSection({ tools, footer, children }: Record<'tools' | 'footer' | 'children', React.ReactNode>) {
  const t = useTranslations('activityPage');
  return (
    <Section title={t('members.title')} hint={t('members.hint')}>
      <div className='flex flex-wrap gap-2'>{tools}</div>
      <div>
        <ColumnNames />
        {children}
        <div className='mt-2 flex min-h-8 flex-wrap items-center justify-between gap-2'>{footer}</div>
      </div>
    </Section>
  );
}

/** The activity page while it loads, laid out like it. */
export function ActivitySkeleton() {
  const t = useTranslations('activityPage');
  return (
    <>
      <PageHeader title={t('title')} back={{ label: t('back') }} />
      <div aria-busy className={INSIGHTS_PAGE}>
        <TimeTools disabled />
        <Section title={t('together.title')} hint={t('together.hint')}>
          <TotalsSkeleton />
        </Section>
        <Results />
        <MembersSection
          tools={
            <>
              <Skeleton className='h-8 min-w-0 flex-1 basis-48 rounded-lg' />
              <Skeleton className={cn('h-8 rounded-lg', SORT_WIDTH)} />
            </>
          }
          footer={<Skeleton className='h-3 w-24' />}
        >
          <ul className={LIST}>
            {Array.from({ length: LOADING_MEMBERS }, (_, index) => (
              <li key={index} className={cn(COLUMNS, 'p-3')}>
                <span className='flex items-center gap-3'>
                  <Skeleton className='h-4 w-6' />
                  <Skeleton className='size-8 shrink-0 rounded-full' />
                  <span className='grid'>
                    <span className='flex h-5 items-center'>
                      <Skeleton className='h-4 w-28' />
                    </span>
                    <span className='flex h-4 items-center md:hidden'>
                      <Skeleton className='h-3 w-24' />
                    </span>
                  </span>
                </span>
                {SORTS.map((column) => (
                  <Skeleton key={column} className={cn('ml-auto h-4 w-12', column !== 'xp' && 'max-md:hidden')} />
                ))}
              </li>
            ))}
          </ul>
        </MembersSection>
      </div>
    </>
  );
}
