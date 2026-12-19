'use client';

import type { GiveawayCreateInput, GiveawaysAnswer, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createGiveaway } from '@/app/dashboard/[serverId]/giveaways/actions';
import { EmojiPicker, PickedEmoji, written } from '@/components/editor/emoji-picker';
import { EndInput, type EndMode } from '@/components/giveaways/end-input';
import { ChannelSelect } from '@/components/settings/channel-select';
import { isDuration } from '@/components/settings/duration-input';
import { LinkField } from '@/components/settings/link-field';
import { NumberInput } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useLeaving } from '@/components/unsaved-provider';
import { useStartOpen } from '@/hooks/use-start-open';
import { endsAtIn, GIVEAWAY_CHANNELS, isEndValid, isWinnerCount, NEW_DURATION, wholeMinute } from '@/lib/giveaways';
import { serverPath } from '@/lib/pages';

/** What a giveaway on a message enters with, unless another is picked, like in Discord. */
const NEW_EMOJI = '🎉';

/** How people enter: with the button of the giveaway's own post, or by reacting to a message that's already there. */
type Kind = 'button' | 'reaction';
const KINDS: Kind[] = ['button', 'reaction'];

interface NewGiveawayDialogProps {
  server: ServerAnswer;
  answer: GiveawaysAnswer;
  isFull: boolean;
  /** Whether it's open from the start, as the page was opened from the overview's quick action. */
  startOpen?: boolean;
}

/** Asks for what a giveaway can't be without, then opens its page, where everything else is set before it's started. */
export function NewGiveawayDialog({ server, answer, isFull, startOpen }: NewGiveawayDialogProps) {
  const t = useTranslations();
  const tNew = useTranslations('giveawaysPage.new');
  const tSettings = useTranslations('giveawaysPage.settings');
  const { navigate } = useLeaving();
  const id = useId();
  const { limits } = answer;
  const opensAtStart = useStartOpen(startOpen, isFull);
  const [isOpen, setIsOpen] = useState(opensAtStart);
  // When it was opened, which a date is checked against, as the page can't look at the clock while it draws
  const [openedAt, setOpenedAt] = useState(() => (opensAtStart ? Date.now() : 0));
  const [isCreating, startCreating] = useTransition();
  const [prize, setPrize] = useState('');
  const [kind, setKind] = useState<Kind>('button');
  const [channelId, setChannelId] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [emoji, setEmoji] = useState(NEW_EMOJI);
  const [winnerCount, setWinnerCount] = useState(1);
  const [duration, setDuration] = useState(NEW_DURATION);
  const [endMode, setEndMode] = useState<EndMode>('duration');
  const [endsAt, setEndsAt] = useState(Number.NaN);
  const isDurationValid = isDuration(duration, limits.duration);
  const isEndReady = endMode === 'duration' ? isDurationValid : isEndValid(endsAt, null, openedAt, limits.duration);
  const place = kind === 'reaction' ? (link.trim() ? { messageLink: link.trim(), emoji } : null) : channelId ? { channelId } : null;
  const isReady = prize.trim() !== '' && place !== null && isWinnerCount(winnerCount, limits.winners) && isEndReady;

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady || !place) return;
    // With a date, the duration only stays for when the date is taken away again on its page
    const input: GiveawayCreateInput = {
      prize: prize.trim(),
      winnerCount,
      durationMinutes: isDurationValid ? duration : NEW_DURATION,
      ...(endMode === 'date' && { endsAt }),
      ...place,
    };
    startCreating(async () => {
      const result = await createGiveaway(server.id, input).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      navigate(serverPath(server.id, `giveaways/${result.answer.id}`));
    });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (isCreating) return;
        setIsOpen(open);
        if (open) setOpenedAt(Date.now());
      }}
    >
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
            <FieldLabel id={`${id}-kind`}>{tNew('kind')}</FieldLabel>
            <ToggleGroup
              type='single'
              variant='outline'
              orientation='vertical'
              aria-labelledby={`${id}-kind`}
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
                  {tNew(`kinds.${entry}`)}
                  <span className='font-normal text-muted-foreground'>{tNew(`kinds.${entry}Hint`)}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Field>
          {/* Both are there, one unseen, so the dialog keeps its height when the other kind is picked */}
          <div className='grid *:col-start-1 *:row-start-1'>
            <Field className={cn('gap-1.5', kind === 'reaction' && 'invisible')}>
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
            <LinkField value={link} isUnseen={kind !== 'reaction'} onChange={setLink}>
              {/* Members can't react with the bot's own emojis, so only the standard ones and the server's */}
              <EmojiPicker server={server} bot={false} onPick={(picked) => setEmoji(typeof picked === 'string' ? picked : written(picked))}>
                <Button type='button' variant='outline' size='icon' aria-label={tNew('emoji')} title={tNew('emoji')}>
                  <PickedEmoji emoji={emoji} server={server} />
                </Button>
              </EmojiPicker>
            </LinkField>
          </div>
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
              <EndInput
                id={`${id}-duration`}
                label={tSettings('durationMinutes.label')}
                from='start'
                mode={endMode}
                onMode={(mode) => {
                  setEndMode(mode);
                  // A date starts where the duration would end, if the giveaway was started now
                  if (mode === 'date' && Number.isNaN(endsAt)) setEndsAt(wholeMinute(endsAtIn(isDurationValid ? duration : NEW_DURATION, Date.now())));
                }}
                duration={duration}
                endsAt={endsAt}
                isValid={isEndReady}
                onDuration={setDuration}
                onEndsAt={setEndsAt}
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
