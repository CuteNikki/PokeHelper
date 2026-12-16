'use client';

import type { RoleMenuAnswer, ServerAnswer } from 'bot/api';
import { ExternalLink, Link, RotateCcw, Send, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { moveRoleMenu, postRoleMenuAgain } from '@/app/dashboard/[serverId]/role-menus/actions';
import { LinkField } from '@/components/role-menus/link-field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface MenuStatusProps {
  server: ServerAnswer;
  botName: string;
  menu: RoleMenuAnswer;
  /** Whether something isn't saved yet, which has to happen before the menu is posted or moved. */
  isChanged: boolean;
  onAnswer: (menu: RoleMenuAnswer) => void;
}

/** Where the menu is in Discord, or why it isn't, with what can be done about it. */
export function MenuStatus({ server, botName, menu, isChanged, onAnswer }: MenuStatusProps) {
  const t = useTranslations();
  const tStatus = useTranslations('roleMenusPage.status');
  const [isPosting, startPosting] = useTransition();
  const { style, ownMessage, status, settings } = menu;
  const place = ownMessage ? 'own' : 'other';
  const { problem, url } = status;
  const channel = server.channels.find((entry) => entry.id === settings.channelId)?.name ?? '';

  function describe() {
    switch (problem) {
      case null:
        return tStatus(ownMessage ? 'posted' : 'reacting', { channel });
      case 'permissions':
        return tStatus(`permissions.${ownMessage && style === 'reactions' ? 'ownReactions' : style}`, { bot: botName, channel });
      case 'noRoles':
      case 'channelGone':
        return tStatus(`${problem}.${place}`);
      default:
        return tStatus(problem);
    }
  }

  function post() {
    startPosting(async () => {
      const result = await postRoleMenuAgain(server.id, menu.id).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      onAnswer(result.answer);
      if (result.answer.status.problem === null) toast.success(t('roleMenusPage.posted'));
    });
  }

  const isWarning = problem !== null && problem !== 'noRoles';
  return (
    <div className='flex flex-col gap-3'>
      <div role='status' className='grid gap-2 text-sm text-muted-foreground'>
        <p className='flex gap-2'>
          {isWarning && <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />}
          <span className='min-w-0 wrap-break-word'>{isChanged ? tStatus('unsaved') : describe()}</span>
        </p>
        {!menu.isFeatureOn && (
          <p className='flex gap-2'>
            <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
            <span className='min-w-0'>{tStatus('featureOff')}</span>
          </p>
        )}
      </div>
      <div className='flex flex-wrap gap-2'>
        {url && (
          <Button variant='outline' asChild>
            <a href={url} target='_blank' rel='noopener noreferrer'>
              <ExternalLink />
              {t('roleMenusPage.open')}
            </a>
          </Button>
        )}
        {ownMessage && problem !== 'missingReactions' && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant='outline' disabled={isChanged || isPosting || settings.roles.length === 0} onClick={post}>
                <Send />
                {t('roleMenusPage.post')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('roleMenusPage.postHint')}</TooltipContent>
          </Tooltip>
        )}
        {problem === 'missingReactions' && (
          <Button variant='outline' disabled={isChanged || isPosting} onClick={post}>
            <RotateCcw />
            {t('roleMenusPage.retry')}
          </Button>
        )}
        {!ownMessage && <MoveDialog serverId={server.id} menuId={menu.id} isDisabled={isChanged} onAnswer={onAnswer} />}
      </div>
    </div>
  );
}

interface MoveDialogProps {
  serverId: string;
  menuId: string;
  isDisabled: boolean;
  onAnswer: (menu: RoleMenuAnswer) => void;
}

/** Puts a menu on another message that's already there. */
function MoveDialog({ serverId, menuId, isDisabled, onAnswer }: MoveDialogProps) {
  const t = useTranslations();
  const tMove = useTranslations('roleMenusPage.move');
  const [isOpen, setIsOpen] = useState(false);
  const [link, setLink] = useState('');
  const [isMoving, startMoving] = useTransition();

  function move(event: React.FormEvent) {
    event.preventDefault();
    startMoving(async () => {
      const result = await moveRoleMenu(serverId, menuId, { link: link.trim() }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      onAnswer(result.answer);
      setIsOpen(false);
      setLink('');
      toast.success(tMove('done'));
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isMoving && setIsOpen(open)}>
      <DialogTrigger asChild>
        <Button variant='outline' disabled={isDisabled}>
          <Link />
          {tMove('button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={move}>
          <DialogHeader>
            <DialogTitle>{tMove('title')}</DialogTitle>
            <DialogDescription>{tMove('text')}</DialogDescription>
          </DialogHeader>
          <LinkField value={link} onChange={setLink} />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isMoving}>
                {t('roleMenusPage.cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isMoving || !link.trim()}>
              {tMove('submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
