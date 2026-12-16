'use client';

import type { TicketCreateAnswer } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useLeaving } from '@/components/unsaved-provider';
import type { ActionResult } from '@/lib/action';

interface NewDialogProps {
  kind: 'panel' | 'type';
  maxName: number;
  isDisabled: boolean;
  /** Whether what else it asks for is there. */
  isReady?: boolean;
  /** Creates it, or returns null if something else has to be solved first, which was said already. */
  create: (name: string) => Promise<ActionResult<TicketCreateAnswer> | null>;
  /** Its page, where everything else is. */
  pathOf: (id: string) => string;
  /** What else it asks for. */
  children?: React.ReactNode;
}

/** Asks for what a panel or a ticket type can't be without, then opens its page. */
export function NewDialog({ kind, maxName, isDisabled, isReady = true, create, pathOf, children }: NewDialogProps) {
  const t = useTranslations();
  const tNew = useTranslations(`ticketsPage.new.${kind}`);
  const { navigate } = useLeaving();
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, startCreating] = useTransition();
  const [name, setName] = useState('');

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady || !name.trim()) return;
    startCreating(async () => {
      const result = await create(name.trim()).catch(() => ({ error: 'unavailable' }) as const);
      if (!result) return;
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(pathOf(result.answer.id));
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isCreating && setIsOpen(open)}>
      <DialogTrigger asChild>
        <Button variant='outline' className='shrink-0' disabled={isDisabled}>
          <Plus />
          {tNew('button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{tNew('title')}</DialogTitle>
            <DialogDescription>{tNew('text')}</DialogDescription>
          </DialogHeader>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-name`}>{tNew('name')}</FieldLabel>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={maxName}
              placeholder={tNew('namePlaceholder')}
              autoComplete='off'
              onChange={(event) => setName(event.target.value)}
            />
            <FieldDescription>{tNew('nameHint')}</FieldDescription>
          </Field>
          {children}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isCreating}>
                {t('ticketsPage.cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isCreating || !isReady || !name.trim()}>
              {t('ticketsPage.new.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
