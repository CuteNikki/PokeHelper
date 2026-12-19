'use client';

import type { ServerAnswer } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createCustomMessage } from '@/app/dashboard/[serverId]/custom-messages/actions';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useLeaving } from '@/components/unsaved-provider';
import { useStartOpen } from '@/hooks/use-start-open';
import { serverPath } from '@/lib/pages';

/** Asks what a new message is called and where it goes, then opens its page, where it's written. */
export function NewMessageDialog({ server, maxName, isFull, startOpen }: { server: ServerAnswer; maxName: number; isFull: boolean; startOpen?: boolean }) {
  const t = useTranslations();
  const tPage = useTranslations('customMessagesPage');
  const { navigate } = useLeaving();
  const id = useId();
  const [isOpen, setIsOpen] = useState(useStartOpen(startOpen, isFull));
  const [isCreating, startCreating] = useTransition();
  const [name, setName] = useState('');
  const [channelId, setChannelId] = useState<string | null>();

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || channelId === undefined) return;
    startCreating(async () => {
      const result = await createCustomMessage(server.id, { name: name.trim(), channelId }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(serverPath(server.id, `custom-messages/${result.answer.id}`));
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
            <DialogTitle>{tPage('new.title')}</DialogTitle>
            <DialogDescription>{tPage('new.text')}</DialogDescription>
          </DialogHeader>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-name`}>{tPage('name.label')}</FieldLabel>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={maxName}
              placeholder={tPage('new.namePlaceholder')}
              autoComplete='off'
              onChange={(event) => setName(event.target.value)}
            />
            <FieldDescription>{tPage('name.hint')}</FieldDescription>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-channel`}>{tPage('channel.label')}</FieldLabel>
            <ChannelSelect
              id={`${id}-channel`}
              server={server}
              value={channelId}
              none={tPage('channel.none')}
              kinds={POST_CHANNELS}
              className='w-full'
              onChange={setChannelId}
            />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isCreating}>
                {tPage('cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isCreating || !name.trim() || channelId === undefined}>
              {tPage('new.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
