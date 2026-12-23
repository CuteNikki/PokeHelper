'use client';

import type { BlacklistKind, BlacklistLimits } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createEntry } from '@/app/dashboard/admin/blacklist/actions';
import { EndPicker, useEndPicker } from '@/components/blacklist/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useLeaving } from '@/components/unsaved-provider';
import { useErrorText } from '@/hooks/use-error-text';
import { blacklistPath } from '@/lib/pages';

const KINDS: BlacklistKind[] = ['user', 'server'];
/** What Discord's IDs look like, as the bot checks them. */
const ID = /^\d{16,20}$/;
/** The longest an ID can be, counted once what's around it is gone, like when a mention was pasted. */
const MAX_ID = 20;

/** Texts that differ by kind, one unseen on top of the other, so the dialog keeps its height when the other is picked. */
function ByKind({ kind, textOf }: { kind: BlacklistKind; textOf: (kind: BlacklistKind) => string }) {
  return (
    <span className='grid *:col-start-1 *:row-start-1'>
      {KINDS.map((each) => (
        <span key={each} className={each === kind ? undefined : 'invisible'}>
          {textOf(each)}
        </span>
      ))}
    </span>
  );
}

/** Asks who or which server, until when and why, then opens the new entry's page. */
export function NewEntryDialog({ limits }: { limits: BlacklistLimits }) {
  const t = useTranslations('blacklistPage');
  const errorOf = useErrorText();
  const { navigate } = useLeaving();
  const formId = useId();
  const picker = useEndPicker(limits.days);
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, startAdding] = useTransition();
  const [kind, setKind] = useState<BlacklistKind>('user');
  const [id, setId] = useState('');
  const [reason, setReason] = useState('');
  const isReady = ID.test(id) && picker.isValid;

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    const expiresAt = picker.read();
    if (expiresAt === undefined) return;
    startAdding(async () => {
      const result = await createEntry({ kind, id, reason: reason.trim() || null, expiresAt }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(errorOf(result.error));
        return;
      }
      setIsOpen(false);
      navigate(blacklistPath(result.answer.id));
    });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (isAdding) return;
        setIsOpen(open);
        if (open) picker.open();
      }}
    >
      <DialogTrigger asChild>
        <Button variant='outline' className='shrink-0'>
          <Plus />
          {t('new.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={add}>
          <DialogHeader>
            <DialogTitle>{t('new.title')}</DialogTitle>
            <DialogDescription>
              <ByKind kind={kind} textOf={(each) => t(`new.texts.${each}`)} />
            </DialogDescription>
          </DialogHeader>
          <ToggleGroup
            type='single'
            variant='outline'
            aria-label={t('new.kind')}
            className='w-full'
            value={kind}
            onValueChange={(value) => value && setKind(value as BlacklistKind)}
          >
            {KINDS.map((each) => (
              <ToggleGroupItem key={each} value={each} className='flex-1'>
                {t(`kinds.${each}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${formId}-id`}>{t('new.id')}</FieldLabel>
            <Input
              id={`${formId}-id`}
              value={id}
              inputMode='numeric'
              autoComplete='off'
              onChange={(event) => setId(event.target.value.replace(/\D/g, '').slice(0, MAX_ID))}
            />
            <FieldDescription>
              <ByKind kind={kind} textOf={(each) => t(`new.idHints.${each}`)} />
            </FieldDescription>
          </Field>
          <EndPicker id={formId} picker={picker} />
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${formId}-reason`}>{t('reason.label')}</FieldLabel>
            <Textarea
              id={`${formId}-reason`}
              value={reason}
              maxLength={limits.reason}
              className='max-h-60'
              onChange={(event) => setReason(event.target.value)}
            />
            <FieldDescription>
              <ByKind kind={kind} textOf={(each) => t(`reason.hints.${each}`)} />
            </FieldDescription>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isAdding}>
                {t('cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' variant='destructive' disabled={isAdding || !isReady}>
              {t('new.confirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
