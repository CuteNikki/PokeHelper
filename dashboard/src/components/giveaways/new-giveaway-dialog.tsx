'use client';

import type { GiveawaysAnswer, ServerAnswer } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createGiveaway } from '@/app/dashboard/[serverId]/giveaways/actions';
import { ChannelSelect } from '@/components/settings/channel-select';
import { DurationInput, isDuration } from '@/components/settings/duration-input';
import { NumberInput } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useLeaving } from '@/components/unsaved-provider';
import { GIVEAWAY_CHANNELS, isWinnerCount } from '@/lib/giveaways';
import { serverPath } from '@/lib/pages';

/** A day, which most giveaways run for, like /giveaway suggests. */
const NEW_DURATION = 24 * 60;

interface NewGiveawayDialogProps {
  server: ServerAnswer;
  answer: GiveawaysAnswer;
  isFull: boolean;
}

/** Asks for what a giveaway can't be without, then opens its page, where everything else is set before it's started. */
export function NewGiveawayDialog({ server, answer, isFull }: NewGiveawayDialogProps) {
  const t = useTranslations();
  const tNew = useTranslations('giveawaysPage.new');
  const tSettings = useTranslations('giveawaysPage.settings');
  const { navigate } = useLeaving();
  const id = useId();
  const { limits } = answer;
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, startCreating] = useTransition();
  const [prize, setPrize] = useState('');
  const [channelId, setChannelId] = useState<string | null>(null);
  const [winnerCount, setWinnerCount] = useState(1);
  const [duration, setDuration] = useState<number | null>(NEW_DURATION);
  const isReady =
    prize.trim() !== '' && channelId !== null && isWinnerCount(winnerCount, limits.winners) && duration !== null && isDuration(duration, limits.duration);

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady || !channelId || duration === null) return;
    startCreating(async () => {
      const result = await createGiveaway(server.id, { prize: prize.trim(), channelId, winnerCount, durationMinutes: duration }).catch(
        () => ({ error: 'unavailable' }) as const,
      );
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(serverPath(server.id, `giveaways/${result.answer.id}`));
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isCreating && setIsOpen(open)}>
      <DialogTrigger asChild>
        <Button variant='outline' className='shrink-0' disabled={isFull}>
          <Plus />
          {tNew('button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={create}>
          <DialogHeader>
            <DialogTitle>{tNew('title')}</DialogTitle>
            <DialogDescription>{tNew('text')}</DialogDescription>
          </DialogHeader>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-prize`}>{tSettings('prize.label')}</FieldLabel>
            <Input
              id={`${id}-prize`}
              value={prize}
              maxLength={limits.prize}
              placeholder={tNew('prizePlaceholder')}
              autoComplete='off'
              onChange={(event) => setPrize(event.target.value)}
            />
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-channel`}>{tSettings('channelId.label')}</FieldLabel>
            <ChannelSelect
              id={`${id}-channel`}
              server={server}
              value={channelId}
              kinds={GIVEAWAY_CHANNELS}
              blocked={answer.blockedChannels}
              className='w-full'
              onChange={setChannelId}
            />
          </Field>
          <div className='flex flex-wrap gap-x-6 gap-y-4'>
            <Field className='w-auto gap-1.5'>
              <FieldLabel htmlFor={`${id}-winners`}>{tSettings('winnerCount.label')}</FieldLabel>
              <NumberInput
                id={`${id}-winners`}
                label={tSettings('winnerCount.label')}
                value={winnerCount}
                isValid={isWinnerCount(winnerCount, limits.winners)}
                onChange={setWinnerCount}
              />
            </Field>
            <Field className='w-auto gap-1.5'>
              <FieldLabel htmlFor={`${id}-duration`}>{tSettings('durationMinutes.label')}</FieldLabel>
              <DurationInput
                id={`${id}-duration`}
                label={tSettings('durationMinutes.label')}
                value={duration}
                isValid={isDuration(duration, limits.duration)}
                onChange={setDuration}
              />
            </Field>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isCreating}>
                {tNew('cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isCreating || !isReady}>
              {tNew('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
