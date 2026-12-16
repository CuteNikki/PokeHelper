'use client';

import type { ServerAnswer, TicketPanelAnswer } from 'bot/api';
import { ExternalLink, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { postTicketPanelAgain } from '@/app/dashboard/[serverId]/tickets/actions';
import { type Note, Notes } from '@/components/tickets/notes';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface PanelStatusProps {
  server: ServerAnswer;
  botName: string;
  panel: TicketPanelAnswer;
  /** Whether something isn't saved yet, which has to happen before the panel is posted. */
  isChanged: boolean;
  onAnswer: (panel: TicketPanelAnswer) => void;
}

/** Where the panel is in Discord, or why it isn't, with what can be done about it. */
export function PanelStatus({ server, botName, panel, isChanged, onAnswer }: PanelStatusProps) {
  const t = useTranslations();
  const tStatus = useTranslations('ticketsPage.status');
  const [isPosting, startPosting] = useTransition();
  const { status, settings } = panel;
  const { problem, url } = status;
  const channel = server.channels.find((entry) => entry.id === settings.channelId)?.name ?? '';

  function post() {
    startPosting(async () => {
      const result = await postTicketPanelAgain(server.id, panel.id).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      onAnswer(result.answer);
      if (result.answer.status.problem === null) toast.success(t('ticketsPage.posted'));
    });
  }

  const notes: Note[] = [
    {
      text: isChanged ? tStatus('unsaved') : tStatus(problem ?? 'posted', { bot: botName, channel }),
      isWarning: problem !== null && problem !== 'noTypes',
    },
    ...(panel.isFeatureOn ? [] : [{ text: tStatus('featureOff'), isWarning: true }]),
  ];
  return (
    <div className='flex flex-col gap-3'>
      <Notes notes={notes} />
      <div className='flex flex-wrap gap-2'>
        {url && (
          <Button variant='outline' asChild>
            <a href={url} target='_blank' rel='noopener noreferrer'>
              <ExternalLink />
              {t('ticketsPage.open')}
            </a>
          </Button>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant='outline' disabled={isChanged || isPosting || settings.typeIds.length === 0} onClick={post}>
              <Send />
              {t('ticketsPage.post')}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('ticketsPage.postHint')}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
