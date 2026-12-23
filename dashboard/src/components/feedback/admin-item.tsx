'use client';

import type { AdminFeedbackItemAnswer, FeedbackKind, FeedbackStatus } from 'bot/api';
import { Check, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { answerFeedback, deleteFeedback, markFeedbackRead } from '@/app/dashboard/admin/feedback/actions';
import { Person } from '@/components/admin/person';
import { useWhen } from '@/components/cases/shared';
import { Conversation, ConversationSkeleton, FEEDBACK_STATUSES } from '@/components/feedback/shared';
import { PageHeader } from '@/components/page-header';
import { DeleteItem } from '@/components/settings/delete-item';
import { Facts } from '@/components/settings/facts';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, Setting } from '@/components/settings/section';
import { Count } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useErrorText } from '@/hooks/use-error-text';
import { ADMIN_FEEDBACK_PATH } from '@/lib/pages';

const STATUS_WIDTH = 'w-full sm:w-44';

type Fact = 'from' | 'source' | 'date' | 'status';

interface LayoutProps {
  facts: Record<Fact, React.ReactNode>;
  /** What it's about, or nothing while it loads. */
  title: React.ReactNode;
  conversation: React.ReactNode;
  answer: React.ReactNode;
  remove: React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ facts, title, conversation, answer, remove, idOf }: LayoutProps) {
  const t = useTranslations('feedbackPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.about')}>
        <div className='grid grid-cols-1 gap-4'>
          <div className='text-base font-medium wrap-anywhere'>{title}</div>
          <Facts facts={Object.entries(facts).map(([key, value]) => ({ key, label: t(`facts.${key as Fact}`), value }))} />
        </div>
      </Section>
      <Section title={t('sections.conversation')} hint={t('conversation.hint')}>
        {conversation}
        {answer}
      </Section>
      <Section title={t('sections.delete')}>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={t('delete.hint')}>
          {remove}
        </Setting>
      </Section>
    </div>
  );
}

/** Answering, setting another status, or both, which they're told in one DM. */
function AnswerForm({ item, onAnswer }: { item: AdminFeedbackItemAnswer; onAnswer: (item: AdminFeedbackItemAnswer) => void }) {
  const t = useTranslations('feedbackPage');
  const errorOf = useErrorText();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<FeedbackStatus>(item.status);
  const [isSending, startSending] = useTransition();
  const isReady = text.trim() !== '' || status !== item.status;

  function send(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startSending(async () => {
      const result = await answerFeedback(item.id, { text: text.trim() || null, status }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) return void toast.error(errorOf(result.error));
      setText('');
      onAnswer(result.answer);
      if (result.answer.isDelivered === false) toast.info(t('answer.undelivered'));
      else toast.success(t('answer.sent'));
    });
  }

  function markRead() {
    startSending(async () => {
      const result = await markFeedbackRead(item.id).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) return void toast.error(errorOf(result.error));
      onAnswer(result.answer);
    });
  }

  return (
    <form className='grid grid-cols-1 gap-3 border-t pt-5' onSubmit={send}>
      <div className='grid grid-cols-1 gap-2'>
        <Textarea
          aria-label={t('answer.label')}
          placeholder={t('answer.label')}
          value={text}
          maxLength={item.limits.text}
          className='max-h-80 min-h-24'
          onChange={(event) => setText(event.target.value)}
        />
        <Count count={text.length} max={item.limits.text} />
      </div>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Select value={status} disabled={isSending} onValueChange={(value) => setStatus(value as FeedbackStatus)}>
          <SelectTrigger aria-label={t('status')} className={STATUS_WIDTH}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FEEDBACK_STATUSES.map((each) => (
              <SelectItem key={each} value={each}>
                {t(`statuses.${item.kind}.${each}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className='flex flex-wrap gap-2'>
          {item.isWaiting && (
            <Button type='button' variant='outline' disabled={isSending} onClick={markRead}>
              <Check />
              {t('answer.read')}
            </Button>
          )}
          <Button type='submit' disabled={isSending || !isReady}>
            <Send />
            {t('answer.send')}
          </Button>
        </div>
      </div>
    </form>
  );
}

const useHeaderTitle = () => {
  const t = useTranslations('feedbackPage');
  return (kind: FeedbackKind, number: number) => `${t(`kinds.${kind}`)} ${number}`;
};

/** One bug report or feature request for the developers: who sent it, everything written about it, and a field to answer. */
export function AdminFeedbackItemPage({ feedback }: { feedback: AdminFeedbackItemAnswer }) {
  const t = useTranslations('feedbackPage');
  const when = useWhen();
  const titleOf = useHeaderTitle();
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const [item, setItem] = useState(feedback);
  const nameOf = (userId: string | null) => item.people.find((person) => person.id === userId)?.name ?? userId ?? t('conversation.developer');
  const { source } = item;

  return (
    <>
      <PageHeader title={titleOf(item.kind, item.number)} back={{ href: ADMIN_FEEDBACK_PATH, label: t('title') }} />
      <Layout
        idOf={idOf}
        title={item.title}
        facts={{
          from: <Person people={item.people} userId={item.authorId} />,
          source: typeof source === 'string' ? t(`sources.${source}`) : (source.name ?? source.id),
          date: when(item.createdAt),
          status: t(`statuses.${item.kind}.${item.status}`),
        }}
        conversation={
          <Conversation
            item={item}
            messages={item.messages}
            author={nameOf(item.authorId)}
            nameOf={(message) => nameOf(item.messages.find((entry) => entry.id === message.id)?.authorId ?? null)}
          />
        }
        // Starts over with the status it has by then, like when it was changed in Discord meanwhile
        answer={<AnswerForm key={item.status} item={item} onAnswer={setItem} />}
        remove={
          <DeleteItem
            id={idOf('delete')}
            texts={{
              button: t('delete.button'),
              title: t('delete.title', { name: titleOf(item.kind, item.number) }),
              hint: t('delete.text'),
              confirm: t('delete.button'),
              cancel: t('cancel'),
              done: t('delete.done'),
            }}
            listPath={ADMIN_FEEDBACK_PATH}
            onDelete={() => deleteFeedback(item.id)}
          />
        }
      />
    </>
  );
}

/** A report while it loads, one that waits for an answer, as most that are opened do. */
export function AdminFeedbackItemSkeleton() {
  const t = useTranslations('feedbackPage');
  const line = (width: string) => (
    <span className='flex h-5 items-center'>
      <Skeleton className={`h-3.5 ${width}`} />
    </span>
  );
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('title') }} />
      <Layout
        idOf={(key) => key}
        title={
          <span className='flex h-6 items-center'>
            <Skeleton className='h-4 w-56 max-w-full' />
          </span>
        }
        facts={{
          from: (
            <span className='flex items-center gap-2'>
              <Skeleton className='size-6 shrink-0 rounded-full' />
              <span className='grid min-w-0 flex-1'>
                {line('w-24')}
                <span className='flex h-4 items-center'>
                  <Skeleton className='h-3 w-40 max-w-full' />
                </span>
              </span>
            </span>
          ),
          source: line('w-28'),
          date: line('w-36'),
          status: line('w-16'),
        }}
        conversation={<ConversationSkeleton />}
        answer={
          <div className='grid grid-cols-1 gap-3 border-t pt-5'>
            <div className='grid grid-cols-1 gap-2'>
              <Skeleton className='h-24 rounded-lg' />
              <Skeleton className='ml-auto h-4 w-12' />
            </div>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <Skeleton className={`h-8 rounded-lg ${STATUS_WIDTH}`} />
              <div className='flex flex-wrap gap-2'>
                <Button variant='outline' disabled>
                  <Check />
                  {t('answer.read')}
                </Button>
                <Button disabled>
                  <Send />
                  {t('answer.send')}
                </Button>
              </div>
            </div>
          </div>
        }
        remove={<Skeleton className='h-8 w-24 rounded-lg' />}
      />
    </div>
  );
}
