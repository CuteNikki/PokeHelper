'use client';

import type { AlertPlatform, ServerAnswer, SocialAlertsAnswer } from 'bot/api';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createSocialAlert } from '@/app/dashboard/[serverId]/social-alerts/actions';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLeaving } from '@/components/unsaved-provider';
import { useStartOpen } from '@/hooks/use-start-open';
import { serverPath } from '@/lib/pages';
import { PLATFORM_ICONS } from '@/lib/social-alerts';

interface NewAlertDialogProps {
  server: ServerAnswer;
  answer: SocialAlertsAnswer;
  isFull: boolean;
  startOpen?: boolean;
}

/** Asks what a new alert follows and where it posts, then opens its page, where its messages are changed. */
export function NewAlertDialog({ server, answer, isFull, startOpen }: NewAlertDialogProps) {
  const t = useTranslations();
  const tNew = useTranslations('socialAlertsPage.new');
  const tPlatforms = useTranslations('socialAlertsPage.platforms');
  const { navigate } = useLeaving();
  const id = useId();
  const [isOpen, setIsOpen] = useState(useStartOpen(startOpen, isFull));
  const [isCreating, startCreating] = useTransition();
  const [platform, setPlatform] = useState<AlertPlatform>(answer.platforms[0] ?? 'youtube');
  const [source, setSource] = useState('');
  const [channelId, setChannelId] = useState<string | null>(null);
  const isReady = source.trim() !== '' && channelId !== null;

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startCreating(async () => {
      const result = await createSocialAlert(server.id, { platform, source: source.trim(), channelId }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(serverPath(server.id, `social-alerts/${result.answer.id}`));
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
            <FieldLabel htmlFor={`${id}-platform`}>{tNew('platform')}</FieldLabel>
            <Select value={platform} onValueChange={(value) => setPlatform(value as AlertPlatform)}>
              <SelectTrigger id={`${id}-platform`} className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {answer.platforms.map((entry) => {
                  const Icon = PLATFORM_ICONS[entry];
                  return (
                    <SelectItem key={entry} value={entry}>
                      <Icon />
                      {tPlatforms(entry)}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-source`}>{tNew('source.label')}</FieldLabel>
            <Input
              id={`${id}-source`}
              value={source}
              maxLength={answer.limits.source}
              placeholder={tNew(`source.placeholder.${platform}`)}
              autoComplete='off'
              onChange={(event) => setSource(event.target.value)}
            />
            <FieldDescription>{tNew(`source.hint.${platform}`)}</FieldDescription>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-channel`}>{tNew('channel')}</FieldLabel>
            <ChannelSelect
              id={`${id}-channel`}
              server={server}
              value={channelId ?? undefined}
              kinds={POST_CHANNELS}
              blocked={answer.blockedChannels}
              className='w-full'
              onChange={setChannelId}
            />
          </Field>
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
