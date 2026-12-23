'use client';

import type { MyFeedbackItemAnswer } from 'bot/api';
import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteMyFeedback, replyToFeedback } from '@/app/dashboard/me/feedback/actions';
import { useWhen } from '@/components/cases/shared';
import { Conversation, ConversationSkeleton } from '@/components/feedback/shared';
import { PageHeader } from '@/components/page-header';
import { DeleteItem } from '@/components/settings/delete-item';
import { Facts } from '@/components/settings/facts';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, Setting } from '@/components/settings/section';
import { Count } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useErrorText } from '@/hooks/use-error-text';
import { mePath } from '@/lib/pages';

const LIST_PATH = mePath('feedback');

interface LayoutProps {
  title: React.ReactNode;
  facts: Record<'date' | 'status', React.ReactNode>;
  conversation: React.ReactNode;
  reply: React.ReactNode;
  remove: React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ title, facts, conversation, reply, remove, idOf }: LayoutProps) {
  const t = useTranslations('feedbackPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.about')}>
        <div className='grid grid-cols-1 gap-4'>
          <div className='text-base font-medium wrap-anywhere'>{title}</div>
          <Facts
            facts={[
              { key: 'status', label: t('facts.status'), value: facts.status },
              { key: 'date', label: t('facts.date'), value: facts.date },
            ]}
          />
        </div>
      </Section>
      <Section title={t('sections.conversation')} hint={t('mine.conversationHint')}>
        {conversation}
        {reply}
      </Section>
      <Section title={t('sections.delete')}>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={t('mine.deleteHint')}>
          {remove}
        </Setting>
      </Section>
    </div>
  );
}

function ReplyForm({ item, onAnswer }: { item: MyFeedbackItemAnswer; onAnswer: (item: MyFeedbackItemAnswer) => void }) {
  const t = useTranslations('feedbackPage');
  const errorOf = useErrorText();
  const [text, setText] = useState('');
  const [isSending, startSending] = useTransition();
  const isReady = text.trim() !== '';

  function send(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startSending(async () => {
      const result = await replyToFeedback(item.id, { text: text.trim() }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) return void toast.error(errorOf(result.error));
      setText('');
      onAnswer(result.answer);
      toast.success(t('answer.sent'));
    });
  }

  return (
    <form className='grid grid-cols-1 gap-3 border-t pt-5' onSubmit={send}>
      <div className='grid grid-cols-1 gap-2'>
        <Textarea
          aria-label={t('mine.reply')}
          placeholder={t('mine.reply')}
          value={text}
          maxLength={item.limits.text}
          className='max-h-80 min-h-24'
          onChange={(event) => setText(event.target.value)}
        />
        <Count count={text.length} max={item.limits.text} />
      </div>
      <Button type='submit' className='justify-self-end' disabled={isSending || !isReady}>
        <Send />
        {t('answer.send')}
      </Button>
    </form>
  );
}

/** One bug report or feature request someone sent, with everything written about it, and a field to write more. */
export function MyFeedbackItemPage({ feedback }: { feedback: MyFeedbackItemAnswer }) {
  const t = useTranslations('feedbackPage');
  const when = useWhen();
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const [item, setItem] = useState(feedback);
  const name = `${t(`kinds.${item.kind}`)} ${item.number}`;

  return (
    <>
      <PageHeader title={name} back={{ href: LIST_PATH, label: t('title') }} />
      <Layout
        idOf={idOf}
        title={item.title}
        facts={{ status: t(`statuses.${item.kind}.${item.status}`), date: when(item.createdAt) }}
        conversation={
          <Conversation
            item={item}
            messages={item.messages}
            author={t('conversation.you')}
            nameOf={(message) => t(message.byDeveloper ? 'conversation.developer' : 'conversation.you')}
          />
        }
        reply={<ReplyForm item={item} onAnswer={setItem} />}
        remove={
          <DeleteItem
            id={idOf('delete')}
            texts={{
              button: t('delete.button'),
              title: t('delete.title', { name }),
              hint: t('delete.text'),
              confirm: t('delete.button'),
              cancel: t('cancel'),
              done: t('delete.done'),
            }}
            listPath={LIST_PATH}
            onDelete={() => deleteMyFeedback(item.id)}
          />
        }
      />
    </>
  );
}

export function MyFeedbackItemSkeleton() {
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
        facts={{ status: line('w-16'), date: line('w-36') }}
        conversation={<ConversationSkeleton />}
        reply={
          <div className='grid grid-cols-1 gap-3 border-t pt-5'>
            <div className='grid grid-cols-1 gap-2'>
              <Skeleton className='h-24 rounded-lg' />
              <Skeleton className='ml-auto h-4 w-12' />
            </div>
            <Button className='justify-self-end' disabled>
              <Send />
              {t('answer.send')}
            </Button>
          </div>
        }
        remove={<Skeleton className='h-8 w-24 rounded-lg' />}
      />
    </div>
  );
}
