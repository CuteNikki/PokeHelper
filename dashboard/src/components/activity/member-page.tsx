'use client';

import type { MemberActivityAnswer, MessageResult, ServerAnswer, VoiceResult } from 'bot/api';
import { cn } from 'cn';
import { ExternalLink, Hash, type LucideIcon, Volume2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef } from 'react';

import { findMemberActivity } from '@/app/dashboard/[serverId]/leveling/activity/actions';
import { MemberPicture, RESULT_COLORS, TimeTools, Totals, TotalsSkeleton, useVoiceTime } from '@/components/activity/shared';
import { INSIGHTS_PAGE } from '@/components/insights/insights-page';
import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { PageNumbers } from '@/components/page-numbers';
import { ItemList, ItemListSkeleton } from '@/components/settings/item-list';
import { Section } from '@/components/settings/section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useActivity } from '@/hooks/use-activity';
import { ACTIVITY_PATH, queryOf, timeOf } from '@/lib/activity';
import { serverPath } from '@/lib/pages';

/** The filter's value for all of them, which the bot gets as no result. */
const ALL = 'all';
const RESULTS: MessageResult[] = ['counted', 'cooldown', 'channel', 'role'];
/** How wide the filter is, which fits the longest result with its count. */
const FILTER_WIDTH = 'w-full sm:w-60';
/** For how many days they're kept, while the bot's real number loads, so the text is as long as it will be. */
const LOADING_DAYS = 90;

interface EntryProps {
  icon: LucideIcon;
  name: string;
  hint: string;
  result: MessageResult | VoiceResult;
  xp: number;
  /** Where a message is in Discord. */
  href?: string;
}

/** A message or a stretch in voice: where and when, what became of it, and its XP. */
function Entry({ icon: Icon, name, hint, result, xp, href }: EntryProps) {
  const t = useTranslations('activityPage');
  const row = (
    <>
      <Icon aria-hidden className='size-5 shrink-0 text-muted-foreground' />
      {/* On phones what became of it has a line of its own */}
      <span className='flex min-w-0 flex-1 gap-x-3 gap-y-1 max-sm:flex-col sm:items-center'>
        <span className='grid min-w-0 flex-1'>
          <span className='truncate font-medium'>{name}</span>
          <span className='text-xs text-muted-foreground tabular-nums'>{hint}</span>
        </span>
        <span className='flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground sm:w-32'>
          <span className={cn('size-2 shrink-0 rounded-full', RESULT_COLORS[result])} />
          {t(`results.${result}`)}
        </span>
      </span>
      <span className={cn('shrink-0 text-right tabular-nums sm:min-w-16', xp > 0 ? 'font-medium' : 'text-muted-foreground')}>
        {xp > 0 ? t('member.earned', { xp }) : '-'}
      </span>
    </>
  );
  const className = 'flex items-center gap-3 p-3 text-sm';
  return (
    <li>
      {href ? (
        <a
          href={href}
          target='_blank'
          rel='noreferrer'
          className={cn(
            className,
            'transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          )}
        >
          {row}
          <ExternalLink role='img' aria-label={t('member.open')} className='size-4 shrink-0 text-muted-foreground' />
        </a>
      ) : (
        <div className={className}>{row}</div>
      )}
    </li>
  );
}

/** What someone did over a time, down to each message and stretch in voice. */
export function MemberActivityPage({ server, activity }: { server: ServerAnswer; activity: MemberActivityAnswer }) {
  const t = useTranslations('activityPage');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const voiceTime = useVoiceTime();
  const { answer, isLoading, load } = useActivity(activity, (query) => findMemberActivity(server.id, activity.userId, query));
  const { person, messages, voice, channels } = answer;
  const all = RESULTS.reduce((sum, result) => sum + messages.counts[result], 0);

  // What was asked for last, which the next change goes on from while its answer is on the way
  const asked = useRef<Record<string, string | number>>({
    ...timeOf(activity),
    ...(activity.messages.result && { result: activity.messages.result }),
    page: activity.messages.page,
    voicePage: activity.voice.page,
  });
  function ask(changes: Record<string, string | number>) {
    asked.current = { ...asked.current, ...changes };
    load(queryOf(asked.current));
  }

  const channelName = (channelId: string) => channels.find(({ id }) => id === channelId)?.name ?? t('member.deletedChannel');
  const date = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone } as const;
  const dayOf = (time: number) => format.dateTime(time, { dateStyle: 'short', timeZone });
  const hintOf = ({ from, to, minutes }: MemberActivityAnswer['voice']['list'][number]) => {
    const end = format.dateTime(to, dayOf(from) === dayOf(to) ? { hour: 'numeric', minute: '2-digit', timeZone } : date);
    return `${t('member.stretch', { from: format.dateTime(from, date), to: end })} · ${voiceTime(minutes)}`;
  };

  return (
    <>
      <PageHeader
        title={person?.name ?? t('unknownMember')}
        back={{ href: `${serverPath(server.id, ACTIVITY_PATH)}?${queryOf(timeOf(answer))}`, label: t('member.back') }}
      />
      <div aria-busy={isLoading} className={cn(INSIGHTS_PAGE, 'transition-opacity', isLoading && 'opacity-60')}>
        <TimeTools
          time={answer}
          disabled={isLoading}
          onPick={(time) => {
            // Only the filter stays
            const { result } = asked.current;
            asked.current = result ? { result } : {};
            ask(time);
          }}
        />
        <Section
          title={t('member.title')}
          hint={answer.rank === null ? t('member.nothing') : t('member.place', { rank: answer.rank, count: answer.ranked })}
          action={<MemberPicture src={person?.avatar} />}
        >
          <Totals time={answer} />
        </Section>
        <Section title={t('member.messages')} hint={t('member.messagesHint', { days: answer.keptDays })}>
          <Select value={messages.result ?? ALL} disabled={isLoading} onValueChange={(value) => ask({ result: value === ALL ? '' : value, page: 1 })}>
            <SelectTrigger aria-label={t('member.filter')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('member.all', { count: all })}</SelectItem>
              {RESULTS.map((result) => (
                <SelectItem key={result} value={result}>
                  {t('member.withResult', { result: t(`results.${result}`), count: messages.counts[result] })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ItemList
            count={messages.list.length}
            none={t('member.noMessages')}
            footer={
              <Footer
                total={t('member.total', { count: messages.total })}
                page={messages.page}
                pages={messages.pages}
                disabled={isLoading}
                onPick={(page) => ask({ page })}
              />
            }
          >
            {messages.list.map(({ messageId, channelId, sentAt, result, xp }) => (
              <Entry
                key={messageId}
                icon={Hash}
                name={channelName(channelId)}
                hint={format.dateTime(sentAt, { ...date, second: '2-digit' })}
                result={result}
                xp={xp}
                href={`https://discord.com/channels/${server.id}/${channelId}/${messageId}`}
              />
            ))}
          </ItemList>
        </Section>
        <Section title={t('member.voice')} hint={t('member.voiceHint')}>
          <ItemList
            count={voice.list.length}
            none={t('member.noVoice')}
            footer={
              <Footer
                total={t('member.stretches', { count: voice.total })}
                page={voice.page}
                pages={voice.pages}
                disabled={isLoading}
                onPick={(voicePage) => ask({ voicePage })}
              />
            }
          >
            {voice.list.map((stretch) => (
              <Entry key={stretch.from} icon={Volume2} name={channelName(stretch.channelId)} hint={hintOf(stretch)} result={stretch.result} xp={stretch.xp} />
            ))}
          </ItemList>
        </Section>
      </div>
    </>
  );
}

interface FooterProps {
  total: string;
  page: number;
  pages: number;
  disabled: boolean;
  onPick: (page: number) => void;
}

/** How many there are, and the buttons to the other pages. */
function Footer({ total, page, pages, disabled, onPick }: FooterProps) {
  return (
    <div className='flex min-h-8 flex-wrap items-center justify-between gap-2'>
      <p className='text-xs text-muted-foreground tabular-nums'>{total}</p>
      {pages > 1 && <PageNumbers page={page} pages={pages} disabled={disabled} onPick={onPick} />}
    </div>
  );
}

/** Someone's activity while it loads, laid out like the page. */
export function MemberActivitySkeleton() {
  const t = useTranslations('activityPage');
  const footer = (
    <div className='flex min-h-8 items-center'>
      <Skeleton className='h-3 w-24' />
    </div>
  );
  return (
    <>
      <PageHeader title={t('title')} back={{ label: t('member.back') }} />
      <div aria-busy className={INSIGHTS_PAGE}>
        <TimeTools disabled />
        <Section title={t('member.title')} hint={<span className='block h-5' />} action={<Skeleton className='size-8 rounded-full' />}>
          <TotalsSkeleton />
        </Section>
        <Section title={t('member.messages')} hint={t('member.messagesHint', { days: LOADING_DAYS })}>
          <Skeleton className={cn('h-8 rounded-lg', FILTER_WIDTH)} />
          <ItemListSkeleton footer={footer} />
        </Section>
        <Section title={t('member.voice')} hint={t('member.voiceHint')}>
          <ItemListSkeleton footer={footer} />
        </Section>
      </div>
    </>
  );
}
