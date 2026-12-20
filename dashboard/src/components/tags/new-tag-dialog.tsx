'use client';

import type { ServerAnswer, TagsAnswer } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createTag } from '@/app/dashboard/[serverId]/tags/actions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { Textarea } from '@/components/ui/textarea';
import { useLeaving } from '@/components/unsaved-provider';
import { useStartOpen } from '@/hooks/use-start-open';
import { serverPath } from '@/lib/pages';
import { asTagName } from '@/lib/tags';

interface NewTagDialogProps {
  server: ServerAnswer;
  limits: TagsAnswer['limits'];
  isFull: boolean;
  startOpen?: boolean;
}

/** Asks for a new tag's name and text, then opens its page, where pictures, buttons and boxes can be added. */
export function NewTagDialog({ server, limits, isFull, startOpen }: NewTagDialogProps) {
  const t = useTranslations();
  const tPage = useTranslations('tagsPage');
  const { navigate } = useLeaving();
  const id = useId();
  const [isOpen, setIsOpen] = useState(useStartOpen(startOpen, isFull));
  const [isCreating, startCreating] = useTransition();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const isReady = name !== '' && text.trim() !== '';

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startCreating(async () => {
      const result = await createTag(server.id, { name, text: text.trim() }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(serverPath(server.id, `tags/${result.answer.id}`));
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
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>/tag</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                id={`${id}-name`}
                value={name}
                maxLength={limits.name}
                placeholder={tPage('name.placeholder')}
                autoComplete='off'
                onChange={(event) => setName(asTagName(event.target.value))}
              />
            </InputGroup>
            <FieldDescription>{tPage('name.hint')}</FieldDescription>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-text`}>{tPage('new.textLabel')}</FieldLabel>
            <Textarea
              id={`${id}-text`}
              value={text}
              maxLength={limits.text}
              placeholder={tPage('new.textPlaceholder')}
              className='max-h-60'
              onChange={(event) => setText(event.target.value)}
            />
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
