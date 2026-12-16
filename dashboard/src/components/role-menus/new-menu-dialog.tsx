'use client';

import type { RoleMenuCreateInput, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createRoleMenu } from '@/app/dashboard/[serverId]/role-menus/actions';
import { LinkField } from '@/components/role-menus/link-field';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useLeaving } from '@/components/unsaved-provider';
import { serverPath } from '@/lib/pages';

/** What members pick with, and whether the bot posts the message or reacts to one that's already there. */
const KINDS = ['buttons', 'reactions', 'other'] as const;
type Kind = (typeof KINDS)[number];

/** Asks for what a menu can't be without, then opens its page, where everything else is. */
export function NewMenuDialog({ server, maxName, isFull }: { server: ServerAnswer; maxName: number; isFull: boolean }) {
  const t = useTranslations();
  const tNew = useTranslations('roleMenusPage.new');
  const { navigate } = useLeaving();
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, startCreating] = useTransition();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Kind>('buttons');
  const [channelId, setChannelId] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const target = getTarget();

  function getTarget(): RoleMenuCreateInput['target'] | null {
    if (kind === 'other') return link.trim() ? { style: 'reactions', link: link.trim() } : null;
    return channelId ? { style: kind, channelId } : null;
  }

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!target || !name.trim()) return;
    startCreating(async () => {
      const result = await createRoleMenu(server.id, { name: name.trim(), target }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(serverPath(server.id, `role-menus/${result.answer.id}`));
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
            <FieldLabel htmlFor={`${id}-name`}>{t('roleMenusPage.settings.name.label')}</FieldLabel>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={maxName}
              placeholder={tNew('namePlaceholder')}
              autoComplete='off'
              onChange={(event) => setName(event.target.value)}
            />
            <FieldDescription>{t('roleMenusPage.settings.name.hint')}</FieldDescription>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel id={`${id}-style`}>{tNew('style')}</FieldLabel>
            <ToggleGroup
              type='single'
              variant='outline'
              orientation='vertical'
              aria-labelledby={`${id}-style`}
              className='w-full'
              value={kind}
              onValueChange={(value) => value && setKind(value as Kind)}
            >
              {KINDS.map((entry) => (
                <ToggleGroupItem
                  key={entry}
                  value={entry}
                  className='h-auto flex-col items-start gap-0 py-2 text-left whitespace-normal data-[state=on]:border-primary'
                >
                  {tNew(entry)}
                  <span className='font-normal text-muted-foreground'>{tNew(`${entry}Hint`)}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Field>
          {/* Both are there, one unseen, so the dialog keeps its height when another kind is picked */}
          <div className='grid *:col-start-1 *:row-start-1'>
            <Field className={cn('gap-1.5', kind === 'other' && 'invisible')}>
              <FieldLabel htmlFor={`${id}-channel`}>{t('roleMenusPage.settings.channelId.label')}</FieldLabel>
              <ChannelSelect id={`${id}-channel`} server={server} value={channelId} kinds={POST_CHANNELS} className='w-full' onChange={setChannelId} />
            </Field>
            <LinkField value={link} isUnseen={kind !== 'other'} onChange={setLink} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isCreating}>
                {t('roleMenusPage.cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isCreating || !target || !name.trim()}>
              {tNew('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
