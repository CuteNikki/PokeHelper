'use client';

import type { CustomMessageAnswer, CustomMessageSettings, ServerAnswer } from 'bot/api';
import { ExternalLink, RotateCcw, Send, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { discardCustomMessage, postCustomMessage } from '@/app/dashboard/[serverId]/custom-messages/actions';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { ActionResult } from '@/lib/action';
import { isEmpty } from '@/lib/message';

interface MessageStatusProps {
  server: ServerAnswer;
  botName: string;
  message: CustomMessageAnswer;
  /** What's on the page, which may not be saved yet. */
  settings: CustomMessageSettings;
  isChanged: boolean;
  /** Why it can't be saved, in words, or null if it can. */
  problem: string | null;
  /** Saves what's changed, which is what's posted. */
  save: () => Promise<boolean>;
  onAnswer: (message: CustomMessageAnswer) => void;
  /** Puts settings back that were there before. */
  onRestore: (settings: CustomMessageSettings) => void;
}

/** What members see of the message, and posting it. */
export function MessageStatus({ server, botName, message, settings, isChanged, problem, save, onAnswer, onRestore }: MessageStatusProps) {
  const t = useTranslations();
  const tPage = useTranslations('customMessagesPage');
  const [isBusy, startRunning] = useTransition();
  const { status } = message;
  const hasChannel = settings.channelId !== null;
  const channel = server.channels.find((entry) => entry.id === settings.channelId)?.name ?? '';
  /** Whether posting it puts a new message in the channel, or shows it on buttons for the first time. */
  const isNew = status.state === 'draft' || status.state === 'gone' || (hasChannel && message.settings.channelId === null);
  const isNothing = isEmpty(settings.content);
  // What's saved has the problem, which a change may have fixed
  const saved = isChanged ? null : status.problem;
  const needsPosting = isNew || isChanged || status.state === 'changed';

  function describe() {
    if (isNothing) return t('editor.problems.empty');
    if (isChanged) return problem ?? tPage('status.unsaved');
    if (saved) return tPage(`status.${saved}`, { bot: botName, channel });
    if (!hasChannel && status.state === 'draft') return tPage('status.draftButtons');
    if (!hasChannel && status.state === 'posted') return tPage('status.postedButtons');
    return tPage(`status.${status.state}`, { channel });
  }

  /** Take what the bot answered, or say what went wrong. Whether it worked. */
  function take(result: ActionResult<CustomMessageAnswer>) {
    if ('error' in result) {
      toast.error(t(`errors.${result.error}`));
      return false;
    }
    onAnswer(result.answer);
    return true;
  }

  function post() {
    startRunning(async () => {
      if (!(await save())) return;
      const isPosted = take(await postCustomMessage(server.id, message.id).catch(() => ({ error: 'unavailable' }) as const));
      if (isPosted) toast.success(tPage(isNew ? (hasChannel ? 'post.done' : 'post.doneButtons') : 'post.updated'));
    });
  }

  function revert() {
    startRunning(async () => {
      const before = message.settings;
      const isReverted = take(await discardCustomMessage(server.id, message.id).catch(() => ({ error: 'unavailable' }) as const));
      if (isReverted) toast(tPage('revert.done'), { action: { label: tPage('revert.undo'), onClick: () => onRestore(before) } });
    });
  }

  return (
    <div className='flex flex-col gap-3'>
      <div role='status' className='grid gap-2 text-sm text-muted-foreground'>
        <p className='flex gap-2'>
          {saved && <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />}
          <span className='min-w-0 wrap-break-word'>{describe()}</span>
        </p>
        {hasChannel && isNew && !isNothing && !saved && <p>{tPage('status.ping')}</p>}
      </div>
      <div className='flex flex-wrap gap-2'>
        <Button disabled={isBusy || isNothing || problem !== null || saved !== null || !needsPosting} onClick={post}>
          <Send />
          {tPage(isNew ? (hasChannel ? 'post.draft' : 'post.draftButtons') : 'post.update')}
        </Button>
        {status.url && (
          <Button variant='outline' asChild>
            <a href={status.url} target='_blank' rel='noopener noreferrer'>
              <ExternalLink />
              {tPage('open')}
            </a>
          </Button>
        )}
        {status.state === 'changed' && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant='outline' disabled={isBusy || isChanged} onClick={revert}>
                <RotateCcw />
                {tPage('revert.button')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{tPage('revert.hint')}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
