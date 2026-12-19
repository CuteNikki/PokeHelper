'use client';

import type { ServerAnswer, SuggestionAnswer, SuggestionStatus } from 'bot/api';
import { ExternalLink } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteSuggestion, saveSuggestionStatus } from '@/app/dashboard/[serverId]/suggestions/actions';
import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { DeleteItem } from '@/components/settings/delete-item';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Count } from '@/components/settings/target-list';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';

type Fact = 'author' | 'posted' | 'votes' | 'channel' | 'post' | 'thread';

interface LayoutProps {
  text: React.ReactNode;
  facts: Partial<Record<Fact, React.ReactNode>>;
  status: React.ReactNode;
  statusHint?: string;
  reason: React.ReactNode;
  remove: React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ text, facts, status, statusHint, reason, remove, idOf }: LayoutProps) {
  const t = useTranslations('suggestionsPage.item');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.suggestion')}>
        {text}
        <dl className='grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm'>
          {Object.entries(facts).map(([key, value]) => (
            <div key={key} className='col-span-2 grid grid-cols-subgrid'>
              <dt className='text-muted-foreground'>{t(`facts.${key as Fact}`)}</dt>
              <dd className='min-w-0'>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title={t('sections.answer')} hint={t('answerHint')}>
        <Setting id={idOf('status')} label={t('status.label')} hint={statusHint ?? t('status.hint')} wide>
          {status}
        </Setting>
        <ListSetting label={t('reason.label')} hint={t('reason.hint')}>
          {reason}
        </ListSetting>
      </Section>
      <Section title={t('sections.delete')}>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={t('delete.hint')}>
          {remove}
        </Setting>
      </Section>
    </div>
  );
}

/** A link that leaves the dashboard for Discord. */
function DiscordLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target='_blank' rel='noreferrer' className='inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline'>
      {children}
      <ExternalLink aria-hidden className='size-3.5 shrink-0 text-muted-foreground' />
    </a>
  );
}

export function SuggestionPage({ server, suggestion }: { server: ServerAnswer; suggestion: SuggestionAnswer }) {
  const t = useTranslations('suggestionsPage');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const { answer, settings, change, bar } = useDraft({
    loaded: suggestion,
    settingsOf: (loaded) => ({ status: loaded.status, reason: loaded.reason ?? '' }),
    problemOf: () => null,
    save: ({ status, reason }) => saveSuggestionStatus(server.id, suggestion.id, { status, reason: reason.trim() || null }),
  });
  const nameOf = (userId: string) => answer.people.find((person) => person.id === userId)?.name ?? t('unknownUser');
  const when = (time: number) => format.dateTime(time, { dateStyle: 'medium', timeStyle: 'short', timeZone });
  const channel = server.channels.find((entry) => entry.id === answer.channelId);
  const title = t('item.title', { number: answer.number });
  const listPath = serverPath(server.id, 'suggestions');

  return (
    <>
      <PageHeader title={title} back={{ href: listPath, label: t('item.back') }} />
      <Layout
        idOf={idOf}
        text={<p className='rounded-xl bg-muted/50 p-4 text-sm wrap-anywhere whitespace-pre-wrap'>{answer.text}</p>}
        facts={{
          author: t(answer.anonymous ? 'item.authorAnonymous' : 'item.authorName', { name: nameOf(answer.authorId) }),
          posted: when(answer.createdAt),
          votes: t('item.votes', { up: answer.votes.up, down: answer.votes.down }),
          channel: channel ? `#${channel.name}` : t('item.deletedChannel'),
          post: answer.url ? <DiscordLink href={answer.url}>{t('item.openPost')}</DiscordLink> : t('item.noPost'),
          ...(answer.threadId && {
            thread: <DiscordLink href={`https://discord.com/channels/${server.id}/${answer.threadId}`}>{t('item.openThread')}</DiscordLink>,
          }),
        }}
        statusHint={answer.statusById && answer.statusAt ? t('item.status.by', { name: nameOf(answer.statusById), time: when(answer.statusAt) }) : undefined}
        status={
          <Select value={settings.status} onValueChange={(status) => change((before) => ({ ...before, status: status as SuggestionStatus }))}>
            <SelectTrigger id={idOf('status')} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {answer.statuses.map((status) => (
                <SelectItem key={status} value={status}>
                  {t(`statuses.${status}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        reason={
          <div className='grid grid-cols-1 gap-2'>
            <Textarea
              aria-label={t('item.reason.label')}
              value={settings.reason}
              maxLength={answer.limits.reason}
              placeholder={t('item.reason.placeholder')}
              onChange={(event) => change((before) => ({ ...before, reason: event.target.value }))}
            />
            <Count count={settings.reason.length} max={answer.limits.reason} />
          </div>
        }
        remove={
          <DeleteItem
            id={idOf('delete')}
            texts={{
              button: t('item.delete.button'),
              title: t('item.delete.title', { number: answer.number }),
              hint: t('item.delete.dialogHint'),
              confirm: t('item.delete.confirm'),
              cancel: t('item.delete.cancel'),
              done: t('item.delete.done'),
            }}
            listPath={listPath}
            onDelete={() => deleteSuggestion(server.id, suggestion.id, false)}
            other={{ confirm: t('item.delete.keepPost'), done: t('item.delete.done'), onDelete: () => deleteSuggestion(server.id, suggestion.id, true) }}
          />
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** A suggestion while it loads, with a thread, which suggestions get unless a server turns them off. */
export function SuggestionSkeleton() {
  const t = useTranslations('suggestionsPage.item');
  const fact = (width: string) => (
    <span className='flex h-5 items-center'>
      <Skeleton className={`h-3.5 ${width}`} />
    </span>
  );
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <Layout
        idOf={(key) => key}
        text={<Skeleton className='h-13 rounded-xl' />}
        facts={{ author: fact('w-28'), posted: fact('w-36'), votes: fact('w-32'), channel: fact('w-24'), post: fact('w-28'), thread: fact('w-28') }}
        status={<Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />}
        reason={
          <div className='grid grid-cols-1 gap-2'>
            <Skeleton className='h-16 rounded-lg' />
            <Skeleton className='ml-auto h-4 w-12' />
          </div>
        }
        remove={<Skeleton className='h-8 w-24 shrink-0 rounded-lg' />}
      />
    </div>
  );
}
