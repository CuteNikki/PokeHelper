'use client';

import type { FeedbackKind, FeedbackLimits, MyFeedbackAnswer } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { sendFeedback } from '@/app/dashboard/me/feedback/actions';
import { FEEDBACK_KINDS, FeedbackRow } from '@/components/feedback/shared';
import { PageHeader } from '@/components/page-header';
import { ItemList, ItemListSkeleton } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';
import { Count } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useLeaving } from '@/components/unsaved-provider';
import { useErrorText } from '@/hooks/use-error-text';
import { myFeedbackPath } from '@/lib/pages';

function Layout({ action, children }: { action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('feedbackPage');
  return (
    <>
      <PageHeader title={t('title')} />
      <div className={SETTINGS_PAGE}>
        <Section title={t('mine.title')} hint={t('mine.hint')} action={action}>
          {children}
        </Section>
      </div>
    </>
  );
}

/** Asks what it is, in short and in detail, then opens the new report's page. */
function NewFeedbackDialog({ limits }: { limits: FeedbackLimits }) {
  const t = useTranslations('feedbackPage');
  const errorOf = useErrorText();
  const { navigate } = useLeaving();
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, startSending] = useTransition();
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const isReady = title.trim() !== '' && text.trim() !== '';

  function send(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startSending(async () => {
      const result = await sendFeedback({ kind, title: title.trim(), text: text.trim() }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) return void toast.error(errorOf(result.error));
      setIsOpen(false);
      toast.success(t('new.done'));
      navigate(myFeedbackPath(result.answer.id));
    });
  }

  return (
    // What's written stays when it's closed by accident
    <Dialog open={isOpen} onOpenChange={(open) => !isSending && setIsOpen(open)}>
      <DialogTrigger asChild>
        <Button variant='outline' className='shrink-0'>
          <Plus />
          {t('new.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={send}>
          <DialogHeader>
            <DialogTitle>{t('new.title')}</DialogTitle>
            <DialogDescription>{t('new.text')}</DialogDescription>
          </DialogHeader>
          <ToggleGroup
            type='single'
            variant='outline'
            aria-label={t('type')}
            className='w-full'
            value={kind}
            onValueChange={(value) => value && setKind(value as FeedbackKind)}
          >
            {FEEDBACK_KINDS.map((each) => (
              <ToggleGroupItem key={each} value={each} className='flex-1'>
                {t(`kinds.${each}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-title`}>{t('new.short')}</FieldLabel>
            <Input id={`${id}-title`} value={title} maxLength={limits.title} autoComplete='off' onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-text`}>{t('new.details')}</FieldLabel>
            <div className='grid grid-cols-1 gap-2'>
              <Textarea
                id={`${id}-text`}
                value={text}
                maxLength={limits.text}
                placeholder={t(`new.placeholders.${kind}`)}
                className='max-h-60 min-h-28'
                onChange={(event) => setText(event.target.value)}
              />
              <Count count={text.length} max={limits.text} />
            </div>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isSending}>
                {t('cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isSending || !isReady}>
              {t('answer.send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The bug reports and feature requests someone sent, newest first. Each opens its own page. */
export function MyFeedbackPage({ feedback }: { feedback: MyFeedbackAnswer }) {
  const t = useTranslations('feedbackPage');
  const { items, nextAt, limits } = feedback;
  return (
    <Layout action={nextAt === null && <NewFeedbackDialog limits={limits} />}>
      <ItemList
        count={items.length}
        none={t('mine.none')}
        footer={
          <p className='min-h-4 text-xs text-muted-foreground'>
            {nextAt === null ? t('list.total', { count: items.length }) : t('mine.limit', { count: limits.perDay })}
          </p>
        }
      >
        {items.map((item) => (
          <FeedbackRow key={item.id} item={item} href={myFeedbackPath(item.id)} />
        ))}
      </ItemList>
    </Layout>
  );
}

export function MyFeedbackSkeleton() {
  const t = useTranslations('feedbackPage');
  return (
    <div aria-busy>
      <Layout
        action={
          <Button variant='outline' className='shrink-0' disabled>
            <Plus />
            {t('new.button')}
          </Button>
        }
      >
        <ItemListSkeleton footer={<Skeleton className='h-4 w-24' />} />
      </Layout>
    </div>
  );
}
