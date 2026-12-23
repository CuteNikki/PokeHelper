'use client';

import type { ApiErrorCode, BlacklistEntryAnswer, BlacklistKind, BlacklistPerson } from 'bot/api';
import { Check, Clock, OctagonX, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteEntry, denyAppeal, findEntry, liftEntry, saveEntryEnd, saveEntryReason } from '@/app/dashboard/admin/blacklist/actions';
import { EndPicker, EntryRow, entryStateOf, isRunning, KIND_ICONS, targetNameOf, useEndPicker } from '@/components/blacklist/shared';
import { useWhen } from '@/components/cases/shared';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { DeleteItem } from '@/components/settings/delete-item';
import { ItemList } from '@/components/settings/item-list';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, Setting } from '@/components/settings/section';
import { Count } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useClock } from '@/hooks/use-clock';
import { useDraft } from '@/hooks/use-draft';
import { useErrorText } from '@/hooks/use-error-text';
import type { ActionResult } from '@/lib/action';
import { ADMIN_BLACKLIST_PATH } from '@/lib/pages';

type Fact = 'user' | 'server' | 'moderator' | 'date' | 'end' | 'endedBy' | 'endReason';

interface LayoutProps {
  facts: Partial<Record<Fact, React.ReactNode>>;
  /** The user's appeal, with its buttons while nobody answered it, or nothing without one. */
  appeal?: React.ReactNode;
  /** Changing the end of an active entry, and ending it now. */
  running?: React.ReactNode;
  /** Who the reason is for, which differs for users and servers. */
  kind: BlacklistKind;
  reason: React.ReactNode;
  /** The other entries about them, or nothing while there are none. */
  others?: React.ReactNode;
  remove: React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ facts, appeal, running, kind, reason, others, remove, idOf }: LayoutProps) {
  const t = useTranslations('blacklistPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.entry')}>
        {/* Below each other on phones, where an ID next to its label takes several lines */}
        <dl className='grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]'>
          {Object.entries(facts).map(([key, value]) => (
            <div key={key} className='grid sm:col-span-2 sm:grid-cols-subgrid'>
              <dt className='text-muted-foreground'>{t(`facts.${key as Fact}`)}</dt>
              <dd className='min-w-0 wrap-anywhere'>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
      {appeal}
      <Section title={t('sections.reason')}>
        <ListSetting label={t('reason.label')} hint={t(`reason.hints.${kind}`)}>
          {reason}
        </ListSetting>
      </Section>
      {running && <Section title={t('sections.running')}>{running}</Section>}
      {others && (
        <Section title={t('sections.others')} hint={t(`othersHints.${kind}`)}>
          {others}
        </Section>
      )}
      <Section title={t('sections.delete')}>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={t('delete.hint')}>
          {remove}
        </Setting>
      </Section>
    </div>
  );
}

/** A name with a picture and what's under it, like someone's username and ID. */
function Named({ picture, name, details }: { picture: React.ReactNode; name: string; details: string }) {
  return (
    <span className='flex min-w-0 items-center gap-2 text-sm'>
      {picture}
      <span className='grid min-w-0'>
        <span className='truncate font-medium'>{name}</span>
        <span className='text-xs wrap-anywhere text-muted-foreground'>{details}</span>
      </span>
    </span>
  );
}

/** Someone with their picture, name and ID, or their ID alone for those Discord doesn't know anymore. */
function Person({ people, userId }: { people: BlacklistPerson[]; userId: string }) {
  const t = useTranslations('blacklistPage');
  const person = people.find((entry) => entry.id === userId);
  return (
    <Named
      picture={
        person ? (
          // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
          <img src={person.avatar} alt='' className='size-6 shrink-0 rounded-full' />
        ) : (
          <span className='size-6 shrink-0 rounded-full bg-muted' />
        )
      }
      name={person?.name ?? userId}
      details={person ? `@${person.username} · ${userId}` : t('unknownUser')}
    />
  );
}

function ServerFact({ entry }: { entry: BlacklistEntryAnswer }) {
  const t = useTranslations('blacklistPage');
  const Icon = KIND_ICONS.server;
  return (
    <Named
      picture={<Icon aria-hidden className='size-6 shrink-0 text-muted-foreground' />}
      name={entry.serverName ?? entry.targetId}
      details={entry.serverName ? entry.targetId : t('unknownServer')}
    />
  );
}

interface ChangeProps {
  answer: BlacklistEntryAnswer;
  onAnswer: (answer: BlacklistEntryAnswer) => void;
  onError: (error: ApiErrorCode) => void;
  idOf: (key: string) => string;
}

/** Sends a change of the entry, and shows it or what went wrong. */
function useSend({ onAnswer, onError }: Pick<ChangeProps, 'onAnswer' | 'onError'>) {
  const [isSending, startSending] = useTransition();
  const send = (run: () => Promise<ActionResult<BlacklistEntryAnswer>>, done: string, close: () => void) =>
    startSending(async () => {
      const result = await run().catch(() => ({ error: 'unavailable' }) as const);
      close();
      if ('error' in result) return onError(result.error);
      onAnswer(result.answer);
      toast.success(done);
    });
  return { isSending, send };
}

interface AnswerDialogProps {
  title: string;
  text: string;
  /** What the text field is for. */
  label: string;
  /** Between the text and the field, like a switch. */
  children?: React.ReactNode;
  max: number;
  confirm: string;
  isOpen: boolean;
  isSending: boolean;
  onClose: () => void;
  onConfirm: (reason: string | null) => void;
}

/** Asks for a few words that go with ending an entry or turning an appeal down. */
function AnswerDialog({ title, text, label, children, max, confirm, isOpen, isSending, onClose, onConfirm }: AnswerDialogProps) {
  const t = useTranslations('blacklistPage');
  const [reason, setReason] = useState('');
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setReason('');
  }
  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && !isSending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        {children}
        <div className='grid grid-cols-1 gap-2'>
          <Textarea aria-label={label} value={reason} maxLength={max} placeholder={label} onChange={(event) => setReason(event.target.value)} />
          <Count count={reason.length} max={max} />
        </div>
        <DialogFooter>
          <Button variant='outline' disabled={isSending} onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button disabled={isSending} onClick={() => onConfirm(reason.trim() || null)}>
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** What the user wrote on the website, and accepting it or turning it down while nobody did. */
function Appeal({ answer, onAnswer, onError, isWaiting }: Omit<ChangeProps, 'idOf'> & { isWaiting: boolean }) {
  const t = useTranslations('blacklistPage');
  const when = useWhen();
  const { isSending, send } = useSend({ onAnswer, onError });
  const [open, setOpen] = useState<'accept' | 'deny' | null>(null);
  const close = () => setOpen(null);
  return (
    <Section title={t('sections.appeal')} hint={t('appeal.sent', { time: when(answer.appealedAt!) })}>
      {/* For a server it can be anyone who manages it */}
      {answer.kind === 'server' && answer.appealedById && <Person people={answer.people} userId={answer.appealedById} />}
      <p className='text-sm wrap-anywhere whitespace-pre-wrap'>{answer.appealText ?? t('appeal.deleted')}</p>
      {isWaiting && (
        <div className='flex flex-wrap gap-2'>
          <Button variant='outline' onClick={() => setOpen('accept')}>
            <Check />
            {t('appeal.accept')}
          </Button>
          <Button variant='outline' onClick={() => setOpen('deny')}>
            <X />
            {t('appeal.deny')}
          </Button>
        </div>
      )}
      {answer.appealDeniedAt !== null && (
        <div className='grid grid-cols-1 gap-2 border-t pt-4 text-sm'>
          <p className='text-muted-foreground'>{t('appeal.denied', { time: when(answer.appealDeniedAt) })}</p>
          {answer.appealDeniedById && <Person people={answer.people} userId={answer.appealDeniedById} />}
          <p className='wrap-anywhere whitespace-pre-wrap'>{answer.appealAnswer ?? t('appeal.noAnswer')}</p>
        </div>
      )}
      <AnswerDialog
        title={t('appeal.acceptTitle')}
        text={t(`appeal.acceptTexts.${answer.kind}`)}
        label={t('appeal.answer')}
        max={answer.limits.reason}
        confirm={t('appeal.accept')}
        isOpen={open === 'accept'}
        isSending={isSending}
        onClose={close}
        onConfirm={(reason) => send(() => liftEntry(answer.id, { reason, isAppealed: true }), t('appeal.accepted'), close)}
      />
      <AnswerDialog
        title={t('appeal.denyTitle')}
        text={t('appeal.denyText')}
        label={t('appeal.answer')}
        max={answer.limits.reason}
        confirm={t('appeal.deny')}
        isOpen={open === 'deny'}
        isSending={isSending}
        onClose={close}
        onConfirm={(reason) => send(() => denyAppeal(answer.id, { reason }), t('appeal.turnedDown'), close)}
      />
    </Section>
  );
}

/** Changing when an active entry ends, or ending it right away, each after asking in a dialog. */
function RunningActions({ answer, onAnswer, onError, idOf, isWaiting }: ChangeProps & { isWaiting: boolean }) {
  const t = useTranslations('blacklistPage');
  const picker = useEndPicker(answer.limits.days);
  const { isSending, send } = useSend({ onAnswer, onError });
  const [open, setOpen] = useState<'end' | 'lift' | null>(null);
  const [isAppealed, setIsAppealed] = useState(false);
  const close = () => setOpen(null);

  function changeEnd() {
    const expiresAt = picker.read();
    if (expiresAt !== undefined) send(() => saveEntryEnd(answer.id, { expiresAt }), t('end.done'), close);
  }

  return (
    <>
      <Setting id={idOf('end')} label={t('end.label')} hint={t('end.hint')} wide>
        <div className='flex flex-wrap gap-2'>
          <Button
            id={idOf('end')}
            variant='outline'
            onClick={() => {
              picker.open(answer.expiresAt);
              setOpen('end');
            }}
          >
            <Clock />
            {t('end.button')}
          </Button>
          <Button
            variant='outline'
            onClick={() => {
              setIsAppealed(isWaiting);
              setOpen('lift');
            }}
          >
            <OctagonX />
            {t('lift.button')}
          </Button>
        </div>
      </Setting>

      <Dialog open={open === 'end'} onOpenChange={(next) => !next && !isSending && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('end.title', { number: answer.number })}</DialogTitle>
            <DialogDescription>{t('end.text')}</DialogDescription>
          </DialogHeader>
          <EndPicker id={idOf('newEnd')} picker={picker} />
          <DialogFooter>
            <Button variant='outline' disabled={isSending} onClick={close}>
              {t('cancel')}
            </Button>
            <Button disabled={isSending || !picker.isValid} onClick={changeEnd}>
              {t('end.button')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AnswerDialog
        title={t('lift.title', { number: answer.number })}
        text={t(`lift.texts.${answer.kind}`)}
        label={t('lift.reason')}
        max={answer.limits.reason}
        confirm={t('lift.button')}
        isOpen={open === 'lift'}
        isSending={isSending}
        onClose={close}
        onConfirm={(reason) => send(() => liftEntry(answer.id, { reason, isAppealed }), t('lift.done'), close)}
      >
        {/* Also for appeals that came in some other way, like by email. One that's waiting is accepted with it */}
        <Field orientation='horizontal'>
          <FieldLabel htmlFor={idOf('appealed')}>{t('lift.appealed')}</FieldLabel>
          <Switch id={idOf('appealed')} checked={isAppealed} disabled={isWaiting} onCheckedChange={setIsAppealed} />
        </Field>
      </AnswerDialog>
    </>
  );
}

/** One entry with everything about it, its reason to change, its end while it's active, the others about them, and a way to delete it. */
export function BlacklistEntryPage({ entry }: { entry: BlacklistEntryAnswer }) {
  const t = useTranslations('blacklistPage');
  const errorOf = useErrorText();
  const when = useWhen();
  const now = useClock();
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const { answer, setAnswer, settings, change, bar } = useDraft({
    loaded: entry,
    settingsOf: (loaded) => ({ reason: loaded.reason ?? '' }),
    problemOf: () => null,
    save: ({ reason }) => saveEntryReason(entry.id, { reason: reason.trim() || null }),
  });
  const state = entryStateOf(answer, now);
  const running = isRunning(state);
  const isWaiting = state === 'appealWaiting';

  /** Says what went wrong, and loads the entry again when it's over by now, so the page shows how. */
  function showError(error: ApiErrorCode) {
    toast.error(errorOf(error));
    if (error === 'notRunning') void findEntry(entry.id).then((result) => 'answer' in result && setAnswer(result.answer));
  }

  return (
    <>
      <PageHeader title={t('item', { number: answer.number })} back={{ href: ADMIN_BLACKLIST_PATH, label: t('title') }} />
      <Layout
        idOf={idOf}
        kind={answer.kind}
        facts={{
          ...(answer.kind === 'user' ? { user: <Person people={answer.people} userId={answer.targetId} /> } : { server: <ServerFact entry={answer} /> }),
          moderator: answer.moderatorId ? <Person people={answer.people} userId={answer.moderatorId} /> : t('unknownModerator'),
          date: when(answer.createdAt),
          end:
            answer.endedAt !== null
              ? t(`ended.${answer.ending ?? 'lifted'}`, { time: when(answer.endedAt) })
              : answer.expiresAt === null
                ? t('forGood')
                : t(running ? 'until' : 'ranOut', { time: when(answer.expiresAt) }),
          ...(answer.endedAt !== null && {
            endedBy: answer.endedById ? <Person people={answer.people} userId={answer.endedById} /> : t('unknownModerator'),
            ...(answer.endReason && { endReason: answer.endReason }),
          }),
        }}
        appeal={answer.appealedAt !== null && <Appeal answer={answer} onAnswer={setAnswer} onError={showError} isWaiting={isWaiting} />}
        running={running && <RunningActions answer={answer} onAnswer={setAnswer} onError={showError} idOf={idOf} isWaiting={isWaiting} />}
        reason={
          <div className='grid grid-cols-1 gap-2'>
            <Textarea
              aria-label={t('reason.label')}
              value={settings.reason}
              maxLength={answer.limits.reason}
              placeholder={t('noReason')}
              onChange={(event) => change(() => ({ reason: event.target.value }))}
            />
            <Count count={settings.reason.length} max={answer.limits.reason} />
          </div>
        }
        others={
          answer.others.length > 0 && (
            <ItemList count={answer.others.length} none='' footer={<></>}>
              {answer.others.map((other) => (
                <EntryRow key={other.id} entry={other} people={answer.people} now={now} />
              ))}
            </ItemList>
          )
        }
        remove={
          <DeleteItem
            id={idOf('delete')}
            texts={{
              button: t('delete.button'),
              title: t('delete.title', { number: answer.number }),
              hint: t(running ? 'delete.textActive' : 'delete.text', { name: targetNameOf(answer, answer.people) }),
              confirm: t('delete.button'),
              cancel: t('cancel'),
              done: t('delete.done'),
            }}
            listPath={ADMIN_BLACKLIST_PATH}
            onDelete={() => deleteEntry(entry.id)}
          />
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** An entry while it loads, an active one about a user, as most are. */
export function BlacklistEntrySkeleton() {
  const t = useTranslations('blacklistPage');
  const fact = (width: string) => (
    <span className='flex h-5 items-center'>
      <Skeleton className={`h-3.5 ${width}`} />
    </span>
  );
  const person = (
    <span className='flex items-center gap-2'>
      <Skeleton className='size-6 shrink-0 rounded-full' />
      <span className='grid min-w-0 flex-1'>
        <span className='flex h-5 items-center'>
          <Skeleton className='h-3.5 w-24' />
        </span>
        <span className='flex h-4 items-center'>
          <Skeleton className='h-3 w-40 max-w-full' />
        </span>
      </span>
    </span>
  );
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('title') }} />
      <Layout
        idOf={(key) => key}
        kind='user'
        facts={{ user: person, moderator: person, date: fact('w-36'), end: fact('w-44') }}
        reason={
          <div className='grid grid-cols-1 gap-2'>
            <Skeleton className='h-16 rounded-lg' />
            <Skeleton className='ml-auto h-4 w-12' />
          </div>
        }
        running={
          <Setting label={t('end.label')} hint={t('end.hint')} wide>
            <div className='flex flex-wrap gap-2'>
              <Button variant='outline' disabled>
                <Clock />
                {t('end.button')}
              </Button>
              <Button variant='outline' disabled>
                <OctagonX />
                {t('lift.button')}
              </Button>
            </div>
          </Setting>
        }
        remove={
          <Button variant='destructive' disabled>
            <Trash2 />
            {t('delete.button')}
          </Button>
        }
      />
    </div>
  );
}
