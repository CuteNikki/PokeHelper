'use client';

import type { ServerAnswer, SuggestionListAnswer, SuggestionStatus, SuggestionSummary } from 'bot/api';
import { Lightbulb, Trash2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteSuggestionsWithStatus, findSuggestions } from '@/app/dashboard/[serverId]/suggestions/actions';
import { useTimeZone } from '@/components/local-time';
import { PageNumbers } from '@/components/page-numbers';
import { ItemList, ItemListSkeleton, ItemRow, type Tone } from '@/components/settings/item-list';
import { Section } from '@/components/settings/section';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { serverPath } from '@/lib/pages';

/** The filter's value for all of them, which the bot gets as no status. */
const ALL = 'all';
/** How wide the filter is, which fits the longest status with its count. */
const FILTER_WIDTH = 'w-44';

/** Decided ones are done, and the ones still pending wait for an answer. */
export const STATUS_TONES: Record<SuggestionStatus, Tone> = { pending: 'open', approved: 'good', planned: 'good', implemented: 'good', denied: 'idle' };

interface LayoutProps {
  actions: React.ReactNode;
  children: React.ReactNode;
}

function Layout({ actions, children }: LayoutProps) {
  const t = useTranslations('suggestionsPage.list');
  return (
    <Section title={t('title')} hint={t('hint')} action={actions}>
      {children}
    </Section>
  );
}

function SuggestionRow({ server, suggestion, author }: { server: ServerAnswer; suggestion: SuggestionSummary; author: string }) {
  const t = useTranslations('suggestionsPage');
  const format = useFormatter();
  const timeZone = useTimeZone();
  return (
    <ItemRow
      href={serverPath(server.id, `suggestions/${suggestion.id}`)}
      icon={Lightbulb}
      name={t('list.name', { number: suggestion.number, text: suggestion.text })}
      hint={t(suggestion.anonymous ? 'list.rowAnonymous' : 'list.row', {
        author,
        time: format.dateTime(suggestion.createdAt, { dateStyle: 'medium', timeZone }),
        up: suggestion.votes.up,
        down: suggestion.votes.down,
      })}
      state={{ tone: STATUS_TONES[suggestion.status], label: t(`statuses.${suggestion.status}`) }}
    />
  );
}

interface DeleteAllProps {
  server: ServerAnswer;
  status: SuggestionStatus;
  count: number;
  /** While another status loads, as the button is still for the one before. */
  disabled: boolean;
  onDeleted: () => void;
}

/** Deletes all suggestions with the status the list shows, after asking whether their posts go too. */
function DeleteAll({ server, status, count, disabled, onDeleted }: DeleteAllProps) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, startDeleting] = useTransition();
  const statusName = t(`suggestionsPage.statuses.${status}`);

  function remove(keepPosts: boolean) {
    startDeleting(async () => {
      const result = await deleteSuggestionsWithStatus(server.id, status, keepPosts).catch(() => ({ error: 'unavailable' }) as const);
      setIsOpen(false);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t('suggestionsPage.deleteAll.done', { count: result.answer.deleted }));
      onDeleted();
    });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !isDeleting && setIsOpen(open)}>
      <AlertDialogTrigger asChild>
        <Button variant='outline' disabled={disabled || count === 0}>
          <Trash2 />
          {t('suggestionsPage.deleteAll.button')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('suggestionsPage.deleteAll.title', { count, status: statusName })}</AlertDialogTitle>
          <AlertDialogDescription>{t('suggestionsPage.deleteAll.hint')}</AlertDialogDescription>
        </AlertDialogHeader>
        {/* Three buttons don't fit beside each other */}
        <AlertDialogFooter className='sm:flex-col-reverse'>
          <AlertDialogCancel disabled={isDeleting}>{t('suggestionsPage.deleteAll.cancel')}</AlertDialogCancel>
          <Button variant='outline' disabled={isDeleting} onClick={() => remove(true)}>
            {t('suggestionsPage.deleteAll.keepPosts')}
          </Button>
          <Button variant='destructive' disabled={isDeleting} onClick={() => remove(false)}>
            {t('suggestionsPage.deleteAll.confirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The server's suggestions, newest first, a page at a time, which a status can narrow down. Each opens its own page. */
export function SuggestionList({ server, list }: { server: ServerAnswer; list: SuggestionListAnswer }) {
  const t = useTranslations();
  const [answer, setAnswer] = useState(list);
  const [isLoading, startLoading] = useTransition();
  const names = new Map(answer.people.map((person) => [person.id, person.name]));
  const all = Object.values(answer.counts).reduce((sum, count) => sum + count, 0);

  function load(status: SuggestionStatus | null, page: number) {
    startLoading(async () => {
      const result = await findSuggestions(server.id, { status, page }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) toast.error(t(`errors.${result.error}`));
      else setAnswer(result.answer);
    });
  }

  const status = answer.status;
  return (
    <Layout
      actions={
        <div className='flex flex-wrap items-center gap-2'>
          {status && <DeleteAll server={server} status={status} count={answer.total} disabled={isLoading} onDeleted={() => load(status, 1)} />}
          <Select value={status ?? ALL} disabled={isLoading} onValueChange={(value) => load(value === ALL ? null : (value as SuggestionStatus), 1)}>
            <SelectTrigger aria-label={t('suggestionsPage.list.filter')} className={FILTER_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('suggestionsPage.list.all', { count: all })}</SelectItem>
              {answer.statuses.map((option) => (
                <SelectItem key={option} value={option}>
                  {t('suggestionsPage.list.withStatus', { status: t(`suggestionsPage.statuses.${option}`), count: answer.counts[option] })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    >
      <div aria-busy={isLoading} className={isLoading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        <ItemList
          count={answer.suggestions.length}
          none={t(status ? 'suggestionsPage.list.noneWithStatus' : 'suggestionsPage.list.none')}
          footer={
            <div className='flex min-h-8 flex-wrap items-center justify-between gap-2'>
              <p className='text-xs text-muted-foreground tabular-nums'>{t('suggestionsPage.list.total', { count: answer.total })}</p>
              {answer.pages > 1 && <PageNumbers page={answer.page} pages={answer.pages} disabled={isLoading} onPick={(page) => load(status, page)} />}
            </div>
          }
        >
          {answer.suggestions.map((suggestion) => (
            <SuggestionRow
              key={suggestion.id}
              server={server}
              suggestion={suggestion}
              author={names.get(suggestion.authorId) ?? t('suggestionsPage.unknownUser')}
            />
          ))}
        </ItemList>
      </div>
    </Layout>
  );
}

export function SuggestionListSkeleton() {
  return (
    <Layout actions={<Skeleton className={`h-8 rounded-lg ${FILTER_WIDTH}`} />}>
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
