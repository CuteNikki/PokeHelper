'use client';

import type { LeaderboardAddressAnswer, PublicBoard } from 'bot/api';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { saveLeaderboardAddress } from '@/app/dashboard/[serverId]/leaderboard-address';
import { SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { asAddress, GLOBAL_PATH, leaderboardPath, typedAddress } from '@/lib/leaderboard';

/** The row for the short address of a server's leaderboards. */
export function LeaderboardAddressSetting({ address, children }: { address?: string | null; children: React.ReactNode }) {
  const t = useTranslations('leaderboardAddress');
  return (
    <Setting label={t('label')} hint={address ? leaderboardPath(address) : t('hint')} wide>
      {children}
    </Setting>
  );
}

interface LeaderboardAddressProps {
  serverId: string;
  website: LeaderboardAddressAnswer;
  /** The page it's on. Leveling and counting share the address. */
  page: PublicBoard;
  onSaved: (website: LeaderboardAddressAnswer) => void;
}

/** Asks for the short address and saves it right away, apart from the page's other settings, as another server may have it. */
export function LeaderboardAddress({ serverId, website, page, onSaved }: LeaderboardAddressProps) {
  const t = useTranslations('leaderboardAddress');
  const tErrors = useTranslations('errors');
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, startSaving] = useTransition();
  const [text, setText] = useState('');
  const address = asAddress(text);
  // Nothing goes back to the server's ID
  const isReady = address === '' || address.length >= website.limits.min;

  function open(next: boolean) {
    if (isSaving) return;
    if (next) setText(website.address ?? '');
    setIsOpen(next);
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startSaving(async () => {
      const result = await saveLeaderboardAddress(serverId, { address: address || null, page }).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(tErrors(result.error));
        return;
      }
      onSaved(result.answer);
      setIsOpen(false);
      toast.success(t(result.answer.address ? 'saved' : 'removed'));
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={open}>
      <DialogTrigger asChild>
        <Button variant='outline' className={SELECT_WIDTH}>
          <Pencil />
          {t(website.address ? 'change' : 'pick')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={save}>
          <DialogHeader>
            <DialogTitle>{t('label')}</DialogTitle>
            <DialogDescription>{t('about')}</DialogDescription>
          </DialogHeader>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-address`}>{t('field')}</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>{GLOBAL_PATH}/</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                id={`${id}-address`}
                value={text}
                maxLength={website.limits.max}
                placeholder={t('placeholder')}
                autoComplete='off'
                autoCapitalize='none'
                spellCheck={false}
                aria-describedby={`${id}-rules`}
                onChange={(event) => setText(typedAddress(event.target.value))}
              />
            </InputGroup>
            <FieldDescription id={`${id}-rules`}>{t('rules', { min: website.limits.min })}</FieldDescription>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isSaving}>
                {t('cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isSaving || !isReady}>
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
