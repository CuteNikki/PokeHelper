'use client';

import type { RoundLength, RoundLimits, ServerAnswer } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createRound } from '@/app/dashboard/[serverId]/leveling/rounds/actions';
import { LengthFields } from '@/components/rounds/length-fields';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useLeaving } from '@/components/unsaved-provider';
import { serverPath } from '@/lib/pages';
import { isRoundLength, lengthName, ROUNDS_PATH } from '@/lib/rounds';

/** Something else than the week and month servers have from the start. */
const NEW_LENGTH: RoundLength = { every: 3, unit: 'days' };

/** Asks how long a new round is and what it's called, then opens its page, where its winner's role and announcement are. */
export function NewRoundDialog({ server, limits, isFull }: { server: ServerAnswer; limits: RoundLimits; isFull: boolean }) {
  const t = useTranslations();
  const tPage = useTranslations('roundsPage');
  const tRounds = useTranslations('rounds');
  const { navigate } = useLeaving();
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, startCreating] = useTransition();
  const [name, setName] = useState('');
  const [length, setLength] = useState(NEW_LENGTH);
  const isReady = isRoundLength(length, limits);

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startCreating(async () => {
      const result = await createRound(server.id, { name: name.trim() || null, ...length }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(serverPath(server.id, `${ROUNDS_PATH}/${result.answer.id}`));
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isCreating && setIsOpen(open)}>
      <DialogTrigger asChild>
        <Button variant='outline' className='shrink-0' disabled={isFull}>
          <Plus />
          {tPage('new.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={create}>
          <DialogHeader>
            <DialogTitle>{tPage('new.button')}</DialogTitle>
            <DialogDescription>{tPage('new.text')}</DialogDescription>
          </DialogHeader>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-length`}>{tPage('length.label')}</FieldLabel>
            <LengthFields id={`${id}-length`} length={length} limits={limits} onChange={setLength} />
            <FieldDescription>{tPage('length.hint')}</FieldDescription>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-name`}>{tPage('name.label')}</FieldLabel>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={limits.name}
              // What it's called without a name
              placeholder={isReady ? lengthName(length, tRounds) : undefined}
              autoComplete='off'
              onChange={(event) => setName(event.target.value)}
            />
            <FieldDescription>{tPage('name.hint')}</FieldDescription>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isCreating}>
                {tPage('cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isCreating || !isReady}>
              {tPage('new.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
