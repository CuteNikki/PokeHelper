'use client';

import type { GiveawayAnswer, ServerAnswer } from 'bot/api';
import { Ban, Dices, ExternalLink, Flag, Send, TriangleAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { actOnGiveaway } from '@/app/dashboard/[serverId]/giveaways/actions';
import { useTimeZone } from '@/components/local-time';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { GiveawayAction } from '@/lib/bot';

interface GiveawayStatusProps {
  server: ServerAnswer;
  botName: string;
  giveaway: GiveawayAnswer;
  /** Whether something isn't saved yet, which has to happen before it's started or ended. */
  isChanged: boolean;
  onAnswer: (giveaway: GiveawayAnswer) => void;
}

/** Where a giveaway is, and what can be done with it: starting a draft, ending or cancelling a running one, or drawing new winners. */
export function GiveawayStatus({ server, botName, giveaway, isChanged, onAnswer }: GiveawayStatusProps) {
  const t = useTranslations();
  const tStatus = useTranslations('giveawaysPage.status');
  const format = new Intl.DateTimeFormat(useLocale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: useTimeZone() });
  const [isActing, startActing] = useTransition();
  const { status, settings, problem, url, participants } = giveaway;
  const channel = server.channels.find((entry) => entry.id === settings.channelId)?.name ?? '';
  const isReaction = settings.reactionEmoji !== null;

  function act(action: GiveawayAction, done: string) {
    startActing(async () => {
      const result = await actOnGiveaway(server.id, giveaway.id, action).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      onAnswer(result.answer);
      toast.success(done);
    });
  }

  function describe() {
    if (isChanged) return tStatus('unsaved');
    switch (status) {
      case 'draft':
        return tStatus(isReaction ? 'draftReaction' : 'draft', { channel });
      case 'active':
        return tStatus('active', { time: format.format(settings.endsAt ?? 0), count: participants });
      case 'ended':
        return tStatus('ended', { count: participants });
      case 'cancelled':
        return tStatus('cancelled');
    }
  }

  const warnings = [
    ...(problem ? [problem === 'permissions' ? tStatus(isReaction ? 'permissionsReaction' : 'permissions', { bot: botName, channel }) : tStatus(problem)] : []),
    ...(giveaway.isFeatureOn ? [] : [status === 'active' ? tStatus('featureOffRunning') : tStatus('featureOff')]),
  ];
  const confirmTexts = (key: 'endNow' | 'cancel' | 'reroll'): ConfirmTexts => ({
    button: tStatus(`${key}.button`),
    title: tStatus(`${key}.title`),
    // There's no post to say it was cancelled, only the bot's reaction to take off
    text: key === 'cancel' && isReaction ? tStatus('cancelReaction') : tStatus(`${key}.text`),
    confirm: tStatus(`${key}.confirm`),
    keep: tStatus(`${key}.keep`),
  });

  return (
    <div className='flex flex-col gap-3'>
      <div role='status' className='grid gap-2 text-sm text-muted-foreground'>
        <p className='min-w-0 wrap-break-word'>{describe()}</p>
        {warnings.map((warning) => (
          <p key={warning} className='flex gap-2'>
            <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
            <span className='min-w-0'>{warning}</span>
          </p>
        ))}
      </div>
      <div className='flex flex-wrap gap-2'>
        {url && (
          <Button variant='outline' asChild>
            <a href={url} target='_blank' rel='noopener noreferrer'>
              <ExternalLink />
              {tStatus('open')}
            </a>
          </Button>
        )}
        {status === 'draft' && (
          <Button
            disabled={isChanged || isActing || problem !== null || !giveaway.isFeatureOn}
            onClick={() => act('start', tStatus(isReaction ? 'startedReaction' : 'started'))}
          >
            <Send />
            {tStatus('start')}
          </Button>
        )}
        {status === 'active' && (
          <>
            <Confirm icon={Flag} texts={confirmTexts('endNow')} isDisabled={isChanged || isActing} onConfirm={() => act('end', tStatus('endedNow'))} />
            <Confirm icon={Ban} texts={confirmTexts('cancel')} isDisabled={isChanged || isActing} onConfirm={() => act('cancel', tStatus('cancelledNow'))} />
          </>
        )}
        {status === 'ended' && (
          <Confirm
            icon={Dices}
            texts={confirmTexts('reroll')}
            isDisabled={isActing || giveaway.winners.length === 0}
            onConfirm={() => act('reroll', tStatus('rerolled'))}
          />
        )}
      </div>
    </div>
  );
}

interface ConfirmTexts {
  button: string;
  title: string;
  text: string;
  confirm: string;
  keep: string;
}

interface ConfirmProps {
  icon: typeof Flag;
  texts: ConfirmTexts;
  isDisabled: boolean;
  onConfirm: () => void;
}

/** A button that asks first, as what it does can't be taken back. */
function Confirm({ icon: Icon, texts, isDisabled, onConfirm }: ConfirmProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant='outline' disabled={isDisabled}>
          <Icon />
          {texts.button}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{texts.title}</AlertDialogTitle>
          <AlertDialogDescription>{texts.text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{texts.keep}</AlertDialogCancel>
          <Button
            onClick={() => {
              setIsOpen(false);
              onConfirm();
            }}
          >
            {texts.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
