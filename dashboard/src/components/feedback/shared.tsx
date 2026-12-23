'use client';

import type { FeedbackKind, FeedbackMessage, FeedbackStatus, FeedbackSummary } from 'bot/api';
import { Bug, Lightbulb, type LucideIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { useWhen } from '@/components/cases/shared';
import { useTimeZone } from '@/components/local-time';
import { ItemRow, type Tone } from '@/components/settings/item-list';
import { Skeleton } from '@/components/ui/skeleton';

export const FEEDBACK_KINDS: FeedbackKind[] = ['bug', 'feature'];
export const FEEDBACK_STATUSES: FeedbackStatus[] = ['open', 'accepted', 'done', 'declined'];

export const KIND_ICONS: Record<FeedbackKind, LucideIcon> = { bug: Bug, feature: Lightbulb };

const TONES: Record<FeedbackStatus, Tone> = { open: 'idle', accepted: 'good', done: 'good', declined: 'idle' };

interface FeedbackRowProps {
  item: FeedbackSummary;
  href: string;
  /** Who sent it, on the developers' page. */
  author?: string;
  /** Whether it waits for an answer from the developers, which is shown to them in place of its status. */
  isWaiting?: boolean;
}

/** A report in a list, which opens its page. */
export function FeedbackRow({ item, href, author, isWaiting = false }: FeedbackRowProps) {
  const t = useTranslations('feedbackPage');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const details = [
    `${t(`kinds.${item.kind}`)} ${item.number}`,
    author && t('list.by', { name: author }),
    format.dateTime(item.createdAt, { dateStyle: 'medium', timeZone }),
    item.replies > 0 && t('list.replies', { count: item.replies }),
  ].filter(Boolean);
  return (
    <ItemRow
      href={href}
      icon={KIND_ICONS[item.kind]}
      name={item.title}
      hint={details.join(' · ')}
      state={isWaiting ? { tone: 'open', label: t('waiting') } : { tone: TONES[item.status], label: t(`statuses.${item.kind}.${item.status}`) }}
    />
  );
}

/** Something written, with who by and when above it. */
function Written({ name, at, children }: { name: React.ReactNode; at: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className='grid gap-1 rounded-xl border bg-muted/40 p-4 text-sm'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-4'>
        <div className='min-w-0 font-medium wrap-anywhere'>{name}</div>
        <div className='text-xs text-muted-foreground'>{at}</div>
      </div>
      {children}
    </li>
  );
}

interface ConversationProps {
  item: FeedbackSummary & { text: string };
  messages: FeedbackMessage[];
  /** Whoever wrote the report, by name. */
  author: string;
  nameOf: (message: FeedbackMessage) => string;
}

/** The report and everything written about it since, oldest first, with when its status changed. */
export function Conversation({ item, messages, author, nameOf }: ConversationProps) {
  const t = useTranslations('feedbackPage');
  const when = useWhen();
  const statusOf = (status: FeedbackStatus) => t('conversation.status', { status: t(`statuses.${item.kind}.${status}`) });
  return (
    <ol className='grid grid-cols-1 gap-3'>
      <Written name={author} at={when(item.createdAt)}>
        <p className='wrap-anywhere whitespace-pre-wrap'>{item.text}</p>
      </Written>
      {messages.map((message) =>
        message.text === null ? (
          <li key={message.id} className='flex flex-wrap justify-between gap-x-4 px-4 text-xs text-muted-foreground'>
            <span>{message.status && statusOf(message.status)}</span>
            <span>{when(message.at)}</span>
          </li>
        ) : (
          <Written key={message.id} name={nameOf(message)} at={when(message.at)}>
            <p className='wrap-anywhere whitespace-pre-wrap'>{message.text}</p>
            {message.status && <p className='mt-1 text-xs text-muted-foreground'>{statusOf(message.status)}</p>}
          </Written>
        ),
      )}
    </ol>
  );
}

/** A conversation while it loads, with only the report, as most start. */
export function ConversationSkeleton() {
  return (
    <ol className='grid grid-cols-1 gap-3'>
      <Written name={<Skeleton className='h-4 w-24' />} at={<Skeleton className='h-3 w-28' />}>
        <span className='flex h-5 items-center'>
          <Skeleton className='h-3.5 w-full' />
        </span>
        <span className='flex h-5 items-center'>
          <Skeleton className='h-3.5 w-2/3' />
        </span>
      </Written>
    </ol>
  );
}
