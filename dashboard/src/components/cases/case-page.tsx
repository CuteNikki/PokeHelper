'use client';

import type { ApiErrorCode, CaseAnswer, CaseIssue, ServerAnswer } from 'bot/api';
import { Clock, OctagonX, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteCase, findCase, liftCase, saveCaseEnd, saveCaseReason } from '@/app/dashboard/[serverId]/cases/actions';
import { CASE_ICONS, caseStateOf, nameOf, useIssueText, useWhen } from '@/components/cases/shared';
import { type EndMode, EndInput } from '@/components/giveaways/end-input';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { DeleteItem } from '@/components/settings/delete-item';
import { ItemList, ItemRow } from '@/components/settings/item-list';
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
import type { ActionResult } from '@/lib/action';
import { serverPath } from '@/lib/pages';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
/** What the duration starts as when changing a timeout's or ban's end. */
const START_MINUTES = 60;

type Fact = 'type' | 'member' | 'moderator' | 'date' | 'end';

interface LayoutProps {
  facts: Partial<Record<Fact, React.ReactNode>>;
  /** The case that ended this one and the ones it ended, or nothing while there are none. */
  related?: React.ReactNode;
  reason: React.ReactNode;
  /** Changing the end of a timeout or ban that's on, and ending it now. */
  running?: React.ReactNode;
  remove: React.ReactNode;
  /** Why it can't be deleted though it can be changed, in place of what deleting does. */
  deleteHint?: string;
  /** Why it can't be changed, shown once above everything, as what can't be is turned off. */
  issue?: string;
  idOf: (key: string) => string;
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className='rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground'>{children}</p>;
}

function Layout({ facts, related, reason, running, remove, deleteHint, issue, idOf }: LayoutProps) {
  const t = useTranslations('casesPage.item');
  return (
    <div className={SETTINGS_PAGE}>
      {issue && <Note>{issue}</Note>}
      <Section title={t('sections.case')}>
        <dl className='grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm'>
          {Object.entries(facts).map(([key, value]) => (
            <div key={key} className='col-span-2 grid grid-cols-subgrid'>
              <dt className='text-muted-foreground'>{t(`facts.${key as Fact}`)}</dt>
              <dd className='min-w-0'>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
      {related && (
        <Section title={t('sections.related')} hint={t('relatedHint')}>
          {related}
        </Section>
      )}
      <Section title={t('sections.reason')}>
        <ListSetting label={t('reason.label')} hint={t('reason.hint')}>
          {reason}
        </ListSetting>
      </Section>
      {running && (
        <Section title={t('sections.running')} hint={t('runningHint')}>
          {running}
        </Section>
      )}
      <Section title={t('sections.delete')}>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={deleteHint ?? t('delete.hint')}>
          {remove}
        </Setting>
      </Section>
    </div>
  );
}

/** Someone with their picture, name and ID, or their ID alone for those Discord doesn't know anymore. */
function Person({ answer, userId }: { answer: CaseAnswer; userId: string }) {
  const t = useTranslations('casesPage.item');
  const person = answer.people.find((entry) => entry.id === userId);
  return (
    <span className='flex min-w-0 items-center gap-2'>
      {person ? (
        // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
        <img src={person.avatar} alt='' className='size-6 shrink-0 rounded-full' />
      ) : (
        <span className='size-6 shrink-0 rounded-full bg-muted' />
      )}
      <span className='grid min-w-0'>
        <span className='truncate font-medium'>{person ? person.name : userId}</span>
        <span className='text-xs wrap-anywhere text-muted-foreground'>
          {person ? [`@${person.username}`, !person.isMember && t('left'), userId].filter(Boolean).join(' · ') : t('unknownUser')}
        </span>
      </span>
    </span>
  );
}

interface RunningProps {
  answer: CaseAnswer;
  serverId: string;
  disabled: boolean;
  onAnswer: (answer: CaseAnswer) => void;
  onError: (error: ApiErrorCode) => void;
  idOf: (key: string) => string;
}

/** Changing when a timeout or ban that's on ends, or ending it right away, each after asking in a dialog. */
function RunningActions({ answer, serverId, disabled, onAnswer, onError, idOf }: RunningProps) {
  const t = useTranslations('casesPage.item');
  const [open, setOpen] = useState<'end' | 'lift' | null>(null);
  const [mode, setMode] = useState<EndMode>('duration');
  const [minutes, setMinutes] = useState(START_MINUTES);
  const [endsAt, setEndsAt] = useState(answer.expiresAt ?? Number.NaN);
  const [forGood, setForGood] = useState(false);
  const [reason, setReason] = useState('');
  const [openedAt, setOpenedAt] = useState(0);
  const [isSending, startSending] = useTransition();
  const isBan = answer.type === 'ban';

  const end = mode === 'duration' ? openedAt + minutes * MINUTE : endsAt;
  const isValidAt = (time: number) => Number.isFinite(end) && end > time && end - time <= answer.maxDays * DAY;
  const isValid = isValidAt(openedAt);

  function openDialog(which: 'end' | 'lift') {
    setOpenedAt(Date.now());
    setForGood(false);
    setReason('');
    setOpen(which);
  }

  function send<T>(run: () => Promise<ActionResult<T>>, done: (answer: T) => void) {
    startSending(async () => {
      const result = await run().catch(() => ({ error: 'unavailable' }) as const);
      setOpen(null);
      if ('error' in result) onError(result.error);
      else done(result.answer);
    });
  }

  function changeEnd() {
    // A date picked can be over by now, which the field says then
    if (!forGood && mode === 'date' && !isValidAt(Date.now())) return setOpenedAt(Date.now());
    // Counted from when it's sent, as the dialog may have been open a while
    const expiresAt = forGood ? null : mode === 'duration' ? Date.now() + minutes * MINUTE : endsAt;
    send(
      () => saveCaseEnd(serverId, answer.id, { expiresAt }),
      (next) => {
        onAnswer(next);
        toast.success(t(expiresAt === null ? 'end.doneForGood' : 'end.done'));
      },
    );
  }

  function lift() {
    send(
      () => liftCase(serverId, answer.id, { reason: reason.trim() || null }),
      (next) => {
        onAnswer(next.case);
        toast.success(t(next.alreadyOver ? 'lift.alreadyOver' : 'lift.done'));
      },
    );
  }

  return (
    <>
      <Setting id={idOf('end')} label={t('end.label')} hint={t(isBan ? 'end.hintBan' : 'end.hintTimeout')} wide>
        <div className='flex flex-wrap gap-2'>
          <Button id={idOf('end')} variant='outline' disabled={disabled} onClick={() => openDialog('end')}>
            <Clock />
            {t('end.button')}
          </Button>
          <Button variant='outline' disabled={disabled} onClick={() => openDialog('lift')}>
            <OctagonX />
            {t(isBan ? 'lift.buttonBan' : 'lift.buttonTimeout')}
          </Button>
        </div>
      </Setting>

      <Dialog open={open === 'end'} onOpenChange={(next) => !isSending && setOpen(next ? 'end' : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('end.title', { number: answer.number })}</DialogTitle>
            <DialogDescription>{t(isBan ? 'end.dialogHintBan' : 'end.dialogHintTimeout', { days: answer.maxDays })}</DialogDescription>
          </DialogHeader>
          {isBan && (
            <Field orientation='horizontal'>
              <FieldLabel htmlFor={idOf('forGood')}>{t('end.forGood')}</FieldLabel>
              <Switch id={idOf('forGood')} checked={forGood} onCheckedChange={setForGood} />
            </Field>
          )}
          {!forGood && (
            <EndInput
              id={idOf('newEnd')}
              label={t('end.label')}
              from='now'
              mode={mode}
              onMode={setMode}
              duration={minutes}
              endsAt={endsAt}
              isValid={isValid}
              onDuration={setMinutes}
              onEndsAt={setEndsAt}
            />
          )}
          <DialogFooter>
            <Button variant='outline' disabled={isSending} onClick={() => setOpen(null)}>
              {t('cancel')}
            </Button>
            <Button disabled={isSending || (!forGood && !isValid)} onClick={changeEnd}>
              {t('end.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open === 'lift'} onOpenChange={(next) => !isSending && setOpen(next ? 'lift' : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(isBan ? 'lift.titleBan' : 'lift.titleTimeout', { number: answer.number })}</DialogTitle>
            <DialogDescription>{t('lift.hint')}</DialogDescription>
          </DialogHeader>
          <div className='grid grid-cols-1 gap-2'>
            <Textarea
              aria-label={t('lift.reason')}
              value={reason}
              maxLength={answer.limits.reason}
              placeholder={t('lift.reason')}
              onChange={(event) => setReason(event.target.value)}
            />
            <Count count={reason.length} max={answer.limits.reason} />
          </div>
          <DialogFooter>
            <Button variant='outline' disabled={isSending} onClick={() => setOpen(null)}>
              {t('cancel')}
            </Button>
            <Button disabled={isSending} onClick={lift}>
              {t(isBan ? 'lift.confirmBan' : 'lift.confirmTimeout')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** One case with everything about it, its reason to change, a timeout or ban to change or end, and a way to delete it. */
export function CasePage({ server, modCase }: { server: ServerAnswer; modCase: CaseAnswer }) {
  const t = useTranslations('casesPage');
  const tErrors = useTranslations('errors');
  const when = useWhen();
  const issueText = useIssueText();
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const now = useClock();
  const { answer, setAnswer, settings, change, bar } = useDraft({
    loaded: modCase,
    settingsOf: (loaded) => ({ reason: loaded.reason ?? '' }),
    problemOf: () => null,
    save: ({ reason }) => saveCaseReason(server.id, modCase.id, { reason: reason.trim() || null }),
  });
  const member = nameOf(answer.people, answer.userId);
  const listPath = serverPath(server.id, 'cases');
  const state = caseStateOf(answer, now);
  const issue = answer.changeIssue;
  const describe = (each: CaseIssue | null) => each && issueText(each, member);

  /** Says what went wrong, and loads the case again when it can't be changed anymore, so the page says why. */
  function showError(error: ApiErrorCode) {
    toast.error(tErrors(error));
    if (error === 'caseIssue' || error === 'notRunning') {
      void findCase(server.id, modCase.id).then((result) => 'answer' in result && setAnswer(result.answer));
    }
  }

  const end =
    state === 'running' && answer.expiresAt !== null
      ? t('item.until', { time: when(answer.expiresAt) })
      : state === 'ranOut' && answer.expiresAt !== null
        ? t('item.ranOut', { time: when(answer.expiresAt) })
        : state === 'ended' && answer.endedAt !== null
          ? t('item.ended', { time: when(answer.endedAt) })
          : state === 'forGood'
            ? t('states.forGood')
            : null;
  const Icon = CASE_ICONS[answer.type];

  return (
    <>
      <PageHeader title={t('item.title', { number: answer.number })} back={{ href: listPath, label: t('item.back') }} />
      <Layout
        idOf={idOf}
        issue={describe(issue) ?? undefined}
        facts={{
          type: (
            <span className='flex items-center gap-2'>
              <Icon aria-hidden className='size-4 shrink-0 text-muted-foreground' />
              {t(`types.${answer.type}`)}
            </span>
          ),
          member: <Person answer={answer} userId={answer.userId} />,
          moderator: answer.moderatorId ? <Person answer={answer} userId={answer.moderatorId} /> : t('item.unknownModerator'),
          date: when(answer.createdAt),
          ...(end && { end }),
        }}
        related={
          answer.related.length > 0 && (
            <ItemList count={answer.related.length} none='' footer={<></>}>
              {answer.related.map((other) => (
                <ItemRow
                  key={other.id}
                  href={serverPath(server.id, `cases/${other.id}`)}
                  icon={CASE_ICONS[other.type]}
                  name={t('item.relatedName', { number: other.number })}
                  hint={t(other.endedThis ? 'item.endedThis' : 'item.endedByThis', { time: when(other.createdAt) })}
                  state={{ tone: 'idle', label: t(`types.${other.type}`) }}
                />
              ))}
            </ItemList>
          )
        }
        reason={
          <div className='grid grid-cols-1 gap-2'>
            <Textarea
              aria-label={t('item.reason.label')}
              value={settings.reason}
              disabled={issue !== null}
              maxLength={Math.max(answer.limits.reason, answer.reason?.length ?? 0)}
              placeholder={t('noReason')}
              onChange={(event) => change(() => ({ reason: event.target.value }))}
            />
            <Count count={settings.reason.length} max={Math.max(answer.limits.reason, answer.reason?.length ?? 0)} />
          </div>
        }
        running={
          answer.isRunning && (
            <RunningActions answer={answer} serverId={server.id} disabled={issue !== null} onAnswer={setAnswer} onError={showError} idOf={idOf} />
          )
        }
        deleteHint={issue ? undefined : (describe(answer.deleteIssue) ?? undefined)}
        remove={
          issue || answer.deleteIssue ? (
            <Button id={idOf('delete')} variant='destructive' disabled>
              <Trash2 />
              {t('item.delete.button')}
            </Button>
          ) : (
            <DeleteItem
              id={idOf('delete')}
              texts={{
                button: t('item.delete.button'),
                title: t('item.delete.title', { number: answer.number }),
                hint: t(answer.isRunningTempBan ? 'item.delete.dialogHintTempBan' : 'item.delete.dialogHint'),
                confirm: t('item.delete.confirm'),
                cancel: t('item.cancel'),
                done: t('item.delete.done'),
              }}
              listPath={listPath}
              onDelete={() => deleteCase(server.id, modCase.id)}
            />
          )
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** A case while it loads, a timeout that's on, which has the most to show. */
export function CaseSkeleton() {
  const t = useTranslations('casesPage.item');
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
  // A date and time with words before it, which takes two lines on phones
  const end = (
    <span className='grid h-10 content-center gap-1.5 sm:flex sm:h-5 sm:items-center'>
      <Skeleton className='h-3.5 w-full max-w-44' />
      <Skeleton className='h-3.5 w-20 sm:hidden' />
    </span>
  );
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <Layout
        idOf={(key) => key}
        facts={{ type: fact('w-20'), member: person, moderator: person, date: fact('w-36'), end }}
        reason={
          <div className='grid grid-cols-1 gap-2'>
            <Skeleton className='h-16 rounded-lg' />
            <Skeleton className='ml-auto h-4 w-12' />
          </div>
        }
        running={
          <Setting label={t('end.label')} hint={t('end.hintTimeout')} wide>
            <div className='flex flex-wrap gap-2'>
              <Button variant='outline' disabled>
                <Clock />
                {t('end.button')}
              </Button>
              <Button variant='outline' disabled>
                <OctagonX />
                {t('lift.buttonTimeout')}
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
