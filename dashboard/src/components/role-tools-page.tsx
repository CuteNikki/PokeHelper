'use client';

import type { RoleChangeInput, RoleJobInfo, RolePickAnswer, ServerAnswer, RoleToolsAnswer } from 'bot/api';
import { cn } from 'cn';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { countRoleChange, loadRoleJob, pickMembers, startRoleChange, stopRoleJob } from '@/app/dashboard/[serverId]/role-tools/actions';
import { PageHeader } from '@/components/page-header';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton } from '@/components/settings/skeletons';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { ActionResult } from '@/lib/action';

const ACTIONS = ['give', 'take'] as const;
const TARGETS = ['everyone', 'humans', 'bots', 'role', 'none'] as const;
type Target = (typeof TARGETS)[number];

/** How often a running change is asked about. The bot sends a DM about a finished one nobody asked about for a few seconds. */
const POLL_EVERY = 3000;

/** The answer of an action, or none after saying what went wrong, also when the website can't be reached. */
function useRun() {
  const t = useTranslations('errors');
  return async <T,>(run: Promise<ActionResult<T>>): Promise<T | null> => {
    const result = await run.catch(() => ({ error: 'unavailable' }) as const);
    if ('answer' in result) return result.answer;
    toast.error(t(result.error));
    return null;
  };
}

/** The page with its controls, which are skeletons while it loads, so nothing moves when they come. */
interface LayoutProps {
  idOf: (key: string) => string;
  action: React.ReactNode;
  role: React.ReactNode;
  members: React.ReactNode;
  withRole: React.ReactNode;
  change: React.ReactNode;
  cancel?: React.ReactNode;
  progress: React.ReactNode;
  from: React.ReactNode;
  count: React.ReactNode;
  give: React.ReactNode;
  pick: React.ReactNode;
}

function Layout({ idOf, action, role, members, withRole, change, cancel, progress, from, count, give, pick }: LayoutProps) {
  const t = useTranslations('roleToolsPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('many.title')} hint={t('many.hint')}>
        <Setting id={idOf('action')} label={t('action.label')} wide>
          {action}
        </Setting>
        <Setting id={idOf('role')} label={t('role.label')} hint={t('role.hint')} wide>
          {role}
        </Setting>
        <Setting id={idOf('members')} label={t('members.label')} wide>
          {members}
        </Setting>
        <Setting id={idOf('with')} label={t('with.label')} hint={t('with.hint')} wide>
          {withRole}
        </Setting>
        <div className='flex justify-end'>{change}</div>
      </Section>
      <Section title={t('progress.title')} action={cancel}>
        {progress}
      </Section>
      <Section title={t('random.title')} hint={t('random.hint')}>
        <Setting id={idOf('from')} label={t('random.from.label')} hint={t('random.from.hint')} wide>
          {from}
        </Setting>
        <Setting id={idOf('count')} label={t('random.count.label')} wide>
          {count}
        </Setting>
        <Setting id={idOf('give')} label={t('random.give.label')} hint={t('random.give.hint')} wide>
          {give}
        </Setting>
        <div className='flex justify-end'>{pick}</div>
      </Section>
    </div>
  );
}

/** The latest role change, or that there's none, in as many lines either way, so nothing moves when one starts. */
function Progress({ job, server }: { job: RoleJobInfo | null; server: ServerAnswer }) {
  const t = useTranslations('roleToolsPage');
  const tPickers = useTranslations('pickers');
  const format = useFormatter();
  const nameOf = (roleId: string) => server.roles.find((role) => role.id === roleId)?.name ?? tPickers('deletedRole');

  const title = job ? t(`progress.${job.action}.${job.status}`, { role: nameOf(job.roleId) }) : t('progress.none');
  const who = job && (job.withRoleId ? t(`who.with.${job.target}`, { role: nameOf(job.withRoleId) }) : t(`targets.${job.target}`));
  // Over, it counts who got the change, as it may not have got to everyone
  const done = job ? (job.status === 'running' ? job.handled : job.changed) : 0;
  const details = job
    ? [
        who,
        t('progress.count', { done, total: job.total }),
        job.failed > 0 ? t('progress.failed', { count: job.failed }) : null,
        job.startedBy ? t('progress.by', { name: job.startedBy }) : null,
      ]
    : [t('progress.noneHint')];

  return (
    <div className='grid gap-3'>
      <p role='status' className='min-w-0 text-sm font-medium wrap-anywhere'>
        {title}
      </p>
      <div
        role='progressbar'
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={job?.total ?? 1}
        aria-valuenow={done}
        aria-valuetext={job ? format.number(job.total && done / job.total, { style: 'percent' }) : undefined}
        className='h-2 overflow-hidden rounded-full bg-muted'
      >
        <div
          className={cn('h-full rounded-full transition-[width]', job?.status === 'stopped' ? 'bg-destructive' : 'bg-primary')}
          style={{ width: job?.total ? `${(done / job.total) * 100}%` : 0 }}
        />
      </div>
      <p className='text-sm text-muted-foreground'>{details.filter(Boolean).join(' · ')}</p>
      {job?.stopReason && <p className='text-sm text-destructive'>{t(`stopped.${job.stopReason}`)}</p>}
    </div>
  );
}

/** Who was picked, with their pictures. */
function Picked({ answer }: { answer: RolePickAnswer }) {
  const t = useTranslations('roleToolsPage.random');
  return (
    <div role='status' className='grid gap-3'>
      <p className='text-sm text-muted-foreground'>{t('candidates', { count: answer.candidates })}</p>
      <ul className='grid gap-3 sm:grid-cols-2'>
        {answer.picked.map((person) => (
          <li key={person.id} className='flex min-w-0 items-center gap-3'>
            {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
            <img src={person.avatar} alt='' className='size-8 shrink-0 rounded-full' />
            <span className='grid min-w-0 text-sm'>
              <span className='truncate font-medium'>{person.name}</span>
              <span className={cn('truncate', answer.failed.includes(person.id) ? 'text-destructive' : 'text-muted-foreground')}>
                {answer.failed.includes(person.id) ? t('failed') : `@${person.username}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RoleTools({ server, tools }: { server: ServerAnswer; tools: RoleToolsAnswer }) {
  const t = useTranslations('roleToolsPage');
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const run = useRun();

  const [action, setAction] = useState<RoleChangeInput['action']>('give');
  const [roleId, setRoleId] = useState<string | null>(null);
  const [target, setTarget] = useState<Target>('everyone');
  const [withRoleId, setWithRoleId] = useState<string | null>(null);
  const [job, setJob] = useState(tools.job);
  /** The change that's asked about, with how many members it's for. */
  const [question, setQuestion] = useState<{ change: RoleChangeInput; role: string; count: number } | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isChanging, startChanging] = useTransition();
  const [isStopping, startStopping] = useTransition();

  const [fromRoleId, setFromRoleId] = useState<string | null>(null);
  const [count, setCount] = useState('1');
  const [giveRoleId, setGiveRoleId] = useState<string | null>(null);
  const [picked, setPicked] = useState<RolePickAnswer | null>(null);
  const [isPicking, startPicking] = useTransition();

  const isRunning = job?.status === 'running';
  useEffect(() => {
    if (!isRunning) return;
    let isGone = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      // One that fails is only tried again, as the bot may be restarting
      const result = await loadRoleJob(server.id).catch(() => null);
      if (isGone) return;
      if (result && 'answer' in result) setJob(result.answer.job);
      timer = setTimeout(poll, POLL_EVERY);
    };
    timer = setTimeout(poll, POLL_EVERY);
    return () => {
      isGone = true;
      clearTimeout(timer);
    };
  }, [isRunning, server.id]);

  const rolesFor = (of: RoleChangeInput['action']) => server.roles.filter((role) => (of === 'give' ? role.canGive : tools.takeable.includes(role.id)));
  const targets = TARGETS.filter((each) => action === 'give' || each !== 'none');
  const role = rolesFor(action).find((each) => each.id === roleId);
  const isReady = role !== undefined && (target !== 'role' || withRoleId !== null);

  function changeAction(next: RoleChangeInput['action']) {
    setAction(next);
    // What the other one can't do isn't kept
    if (!rolesFor(next).some((each) => each.id === roleId)) setRoleId(null);
    if (next === 'take' && target === 'none') setTarget('everyone');
  }

  const ask = () =>
    startChanging(async () => {
      if (!role) return;
      const change: RoleChangeInput = { action, roleId: role.id, target, withRoleId };
      const answer = await run(countRoleChange(server.id, change));
      if (!answer) return;
      if (answer.count === 0) {
        toast.info(t(`${action}.nobody`));
        return;
      }
      setQuestion({ change, role: role.name, count: answer.count });
      setIsAsking(true);
    });

  const start = () =>
    startChanging(async () => {
      if (!question) return;
      const answer = await run(startRoleChange(server.id, question.change));
      setIsAsking(false);
      if (answer) setJob(answer.job);
    });

  const stop = () =>
    startStopping(async () => {
      if (!job) return;
      const answer = await run(stopRoleJob(server.id, job.id));
      if (answer) setJob(answer.job);
    });

  const amount = Number(count);
  const isAmount = Number.isInteger(amount) && amount >= 1 && amount <= tools.limits.picked;
  const pick = () =>
    startPicking(async () => {
      const answer = await run(pickMembers(server.id, { fromRoleId, count: amount, giveRoleId }));
      if (answer) setPicked(answer);
    });

  return (
    <>
      <Layout
        idOf={idOf}
        action={
          <Select value={action} onValueChange={(value) => changeAction(value as RoleChangeInput['action'])}>
            <SelectTrigger id={idOf('action')} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ACTIONS.map((each) => (
                <SelectItem key={each} value={each}>
                  {t(`${each}.action`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        role={
          <RoleSelect id={idOf('role')} server={server} roles={rolesFor(action)} none={null} value={roleId} className={SELECT_WIDTH} onChange={setRoleId} />
        }
        members={
          <Select value={target} onValueChange={(value) => setTarget(value as Target)}>
            <SelectTrigger id={idOf('members')} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {targets.map((each) => (
                <SelectItem key={each} value={each}>
                  {t(`targets.${each}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        withRole={
          <RoleSelect
            id={idOf('with')}
            server={server}
            givable={false}
            none={target === 'role' ? null : t('with.any')}
            value={withRoleId}
            className={SELECT_WIDTH}
            onChange={setWithRoleId}
          />
        }
        change={
          <Button disabled={!isReady || isRunning || isChanging} onClick={ask}>
            {t(`${action}.button`)}
          </Button>
        }
        cancel={
          // Kept in place while nothing runs, so nothing moves
          <Button variant='outline' size='sm' className={cn(!isRunning && 'invisible')} disabled={!isRunning || isStopping} onClick={stop}>
            {t('progress.cancel')}
          </Button>
        }
        progress={<Progress job={job} server={server} />}
        from={
          <RoleSelect
            id={idOf('from')}
            server={server}
            givable={false}
            none={t('random.from.everyone')}
            value={fromRoleId}
            className={SELECT_WIDTH}
            onChange={setFromRoleId}
          />
        }
        count={
          <Input
            id={idOf('count')}
            inputMode='numeric'
            value={count}
            aria-invalid={!isAmount}
            className={SELECT_WIDTH}
            onChange={(event) => setCount(event.target.value)}
          />
        }
        give={<RoleSelect id={idOf('give')} server={server} value={giveRoleId} className={SELECT_WIDTH} onChange={setGiveRoleId} />}
        pick={
          <div className='grid w-full gap-5'>
            <Button className='justify-self-end' disabled={!isAmount || isPicking} onClick={pick}>
              {t('random.button')}
            </Button>
            {picked && <Picked answer={picked} />}
          </div>
        }
      />
      <AlertDialog open={isAsking} onOpenChange={(open) => !isChanging && setIsAsking(open)}>
        {question && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className='min-w-0 wrap-anywhere'>
                {t(`${question.change.action}.question`, { role: question.role, count: question.count })}
              </AlertDialogTitle>
              <AlertDialogDescription>{t(`${question.change.action}.hint`)}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isChanging}>{t('keep')}</AlertDialogCancel>
              <Button variant={question.change.action === 'take' ? 'destructive' : 'default'} disabled={isChanging} onClick={start}>
                {t(`${question.change.action}.button`)}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </>
  );
}

/** Give a role to many members at once or take it from them, and pick random members, like /role in Discord. */
export function RoleToolsPage({ server, tools }: { server: ServerAnswer; tools: RoleToolsAnswer }) {
  const t = useTranslations();
  return (
    <>
      <PageHeader title={t('guides.role-tools.title')} />
      {tools.canUse ? (
        <RoleTools server={server} tools={tools} />
      ) : (
        <div className={SETTINGS_PAGE}>
          <Section title={t('roleToolsPage.notRoleManager.title')}>
            <p className='text-sm text-muted-foreground'>{t('roleToolsPage.notRoleManager.text')}</p>
          </Section>
        </div>
      )}
    </>
  );
}

/** The role tools page while it loads. */
export function RoleToolsSkeleton() {
  const t = useTranslations();
  const id = useId();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.role-tools.title')} />
      <Layout
        idOf={(key) => `${id}-${key}`}
        action={<SelectSkeleton />}
        role={<SelectSkeleton />}
        members={<SelectSkeleton />}
        withRole={<SelectSkeleton />}
        change={<Button disabled>{t('roleToolsPage.give.button')}</Button>}
        cancel={
          <Button variant='outline' size='sm' className='invisible' disabled>
            {t('roleToolsPage.progress.cancel')}
          </Button>
        }
        progress={
          <div className='grid gap-3'>
            <div className='flex h-5 items-center'>
              <Skeleton className='h-4 w-40' />
            </div>
            <Skeleton className='h-2 rounded-full' />
            <div className='flex h-5 items-center'>
              <Skeleton className='h-4 w-56 max-w-full' />
            </div>
          </div>
        }
        from={<SelectSkeleton />}
        count={<SelectSkeleton />}
        give={<SelectSkeleton />}
        pick={<Button disabled>{t('roleToolsPage.random.button')}</Button>}
      />
    </div>
  );
}
