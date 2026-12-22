'use client';

import type { RoundAnswer, RoundSettings, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { ChartNoAxesColumn, ChevronRight, Pencil } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteRound, saveRound } from '@/app/dashboard/[serverId]/leveling/rounds/actions';
import { MemberPicture } from '@/components/activity/shared';
import { PageHeader } from '@/components/page-header';
import { LengthFields } from '@/components/rounds/length-fields';
import { SaveBar } from '@/components/save-bar';
import { DeleteItem } from '@/components/settings/delete-item';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useLeaving } from '@/components/unsaved-provider';
import { useDraft } from '@/hooks/use-draft';
import { ACTIVITY_PATH, daysOf, queryOf } from '@/lib/activity';
import { serverPath } from '@/lib/pages';
import { isRoundLength, lengthName, roundName, ROUNDS_PATH, timeLeft } from '@/lib/rounds';

const LIST = 'divide-y overflow-hidden rounded-xl border';
const ROW = 'flex items-center gap-3 p-3 text-sm tabular-nums';
const NONE = 'rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground';
/** How many members the page shows, and how many past rounds while they load. */
const TOP_PLACES = 5;
const LOADING_ROUNDS = 3;

interface PersonRowProps {
  href: string;
  /** Their place, for the round going on. */
  rank?: number;
  name: string;
  picture?: string;
  hint: React.ReactNode;
  xp: number | null;
}

/** Someone with what they earned, and a link to what they or everyone did then. */
function PersonRow({ href, rank, name, picture, hint, xp }: PersonRowProps) {
  const t = useTranslations('activityPage.members');
  const { leaveLink } = useLeaving();
  return (
    <li>
      <a
        href={href}
        onClick={leaveLink}
        className={cn(
          ROW,
          'transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        )}
      >
        {rank && <span className='w-5 shrink-0 text-center text-muted-foreground'>{rank}</span>}
        <MemberPicture src={picture} />
        {/* On phones the XP has a line of its own, as there's no room beside the rest */}
        <span className='flex min-w-0 flex-1 gap-x-3 max-sm:flex-col sm:items-center'>
          <span className='grid min-w-0 flex-1'>
            <span className='truncate font-medium'>{name}</span>
            <span className='truncate text-xs text-muted-foreground'>{hint}</span>
          </span>
          {xp !== null && xp > 0 && <span className='shrink-0 font-medium max-sm:text-xs'>{t('xp', { xp })}</span>}
        </span>
        <ChevronRight aria-hidden className='size-4 shrink-0 text-muted-foreground' />
      </a>
    </li>
  );
}

interface LayoutProps {
  idOf: (key: string) => string;
  nowHint: React.ReactNode;
  now: React.ReactNode;
  activity: React.ReactNode;
  controls: Record<'name' | 'length' | 'role' | 'announce' | 'message' | 'delete', React.ReactNode>;
  announceHint: React.ReactNode;
  past: React.ReactNode;
}

/** The page with its controls, which are skeletons while the round loads, so nothing moves when it comes. */
function Layout({ idOf, nowHint, now, activity, controls, announceHint, past }: LayoutProps) {
  const t = useTranslations('roundsPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('now.title')} hint={nowHint} action={activity}>
        {now}
      </Section>
      <Section title={t('settings')}>
        <Setting id={idOf('name')} label={t('name.label')} hint={t('name.hint')} wide>
          {controls.name}
        </Setting>
        <Setting id={idOf('length')} label={t('length.label')} hint={t('length.hint')} wide>
          {controls.length}
        </Setting>
        <Setting id={idOf('role')} label={t('role.label')} hint={t('role.hint')} wide>
          {controls.role}
        </Setting>
        <Setting id={idOf('announce')} label={t('announce.label')} hint={announceHint}>
          {controls.announce}
        </Setting>
        <Setting label={t('message.label')} hint={t('message.hint')} wide>
          {controls.message}
        </Setting>
      </Section>
      <Section title={t('past.title')} hint={t('past.hint')}>
        {past}
      </Section>
      <Section title={t('delete.section')}>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={t('delete.hint')}>
          {controls.delete}
        </Setting>
      </Section>
    </div>
  );
}

/** A round: how the one going on is going, what's set about it, and who won the ones before. */
export function RoundPage({ server, round }: { server: ServerAnswer; round: RoundAnswer }) {
  const t = useTranslations('roundsPage');
  const tRounds = useTranslations('rounds');
  const tActivity = useTranslations('activityPage');
  const format = useFormatter();
  const time = useNow().getTime();
  const id = useId();
  const { leaveLink } = useLeaving();
  const { answer, settings, change, bar } = useDraft({
    loaded: round,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft, { limits }) => (isRoundLength(draft, limits) ? null : t('length.problem', { max: limits.length[draft.unit], unit: draft.unit })),
    save: (draft, { version }) => saveRound(server.id, round.id, { settings: { ...draft, name: draft.name?.trim() || null }, version }),
  });
  const set = (changes: Partial<RoundSettings>) => change((before) => ({ ...before, ...changes }));
  const { limits, now, past, people, enabled, winnersChannelId } = answer;
  const name = roundName(answer.settings, tRounds);
  const idOf = (key: string) => `${id}-${key}`;

  const personOf = (userId: string | null) => people.find((person) => person.id === userId);
  // Browsers and the server don't agree on which spaces are around the dash
  const days = (from: number, to: number) => format.dateTimeRange(from, to - 1, { month: 'short', day: 'numeric', timeZone: 'UTC' }).replace(/\s/g, ' ');
  const activityPath = (from: number, to: number, userId?: string) =>
    `${serverPath(server.id, userId ? `${ACTIVITY_PATH}/${userId}` : ACTIVITY_PATH)}?${queryOf(daysOf(from, to))}`;
  const left = timeLeft(now.to, time);
  const channel = server.channels.find((entry) => entry.id === winnersChannelId);
  const listPath = serverPath(server.id, ROUNDS_PATH);

  return (
    <>
      <PageHeader title={name} back={{ href: listPath, label: t('back.rounds') }} />
      <Layout
        idOf={idOf}
        nowHint={enabled ? t('now.hint', { days: days(now.from, now.to), left: t(`left.${left.unit}`, { count: left.count }) }) : t('now.off')}
        activity={
          <Button variant='outline' asChild>
            <a href={activityPath(now.from, now.to)} onClick={leaveLink}>
              <ChartNoAxesColumn />
              {t('now.activity')}
            </a>
          </Button>
        }
        now={
          now.top.length > 0 ? (
            <ol className={LIST}>
              {now.top.map(({ userId, xp, messages, counted }, index) => (
                <PersonRow
                  key={userId}
                  href={activityPath(now.from, now.to, userId)}
                  rank={index + 1}
                  name={personOf(userId)?.name ?? tActivity('unknownMember')}
                  picture={personOf(userId)?.avatar}
                  hint={
                    <>
                      <span className='max-sm:hidden'>{t('now.counted', { counted, messages })}</span>
                      <span className='sm:hidden'>{tActivity('members.ofMessages', { counted, messages })}</span>
                    </>
                  }
                  xp={xp}
                />
              ))}
            </ol>
          ) : (
            <p className={NONE}>{t('noLeader')}</p>
          )
        }
        controls={{
          name: (
            <Input
              id={idOf('name')}
              value={settings.name ?? ''}
              maxLength={limits.name}
              // What it's called without a name
              placeholder={isRoundLength(settings, limits) ? lengthName(settings, tRounds) : undefined}
              autoComplete='off'
              className={SELECT_WIDTH}
              onChange={(event) => set({ name: event.target.value || null })}
            />
          ),
          length: <LengthFields id={idOf('length')} length={settings} limits={limits} className={SELECT_WIDTH} onChange={set} />,
          role: <RoleSelect id={idOf('role')} server={server} value={settings.roleId} className={SELECT_WIDTH} onChange={(roleId) => set({ roleId })} />,
          announce: <Switch id={idOf('announce')} checked={settings.announce} onCheckedChange={(announce) => set({ announce })} />,
          message: (
            <Button variant='outline' className={SELECT_WIDTH} asChild>
              <a href={serverPath(server.id, `leveling/messages?message=${round.id}`)} onClick={leaveLink}>
                <Pencil />
                {t('message.edit')}
              </a>
            </Button>
          ),
          delete: (
            <DeleteItem
              id={idOf('delete')}
              texts={{
                button: t('delete.button'),
                title: t('delete.title', { name }),
                hint: t('delete.final'),
                confirm: t('delete.confirm'),
                cancel: t('cancel'),
                done: t('delete.done'),
              }}
              listPath={listPath}
              onDelete={() => deleteRound(server.id, round.id)}
            />
          ),
        }}
        announceHint={channel ? t('announce.channel', { channel: channel.name }) : t('announce.noChannel')}
        past={
          past.length > 0 ? (
            <ul className={LIST}>
              {past.map(({ from, to, winnerId, xp }) => (
                <PersonRow
                  key={from}
                  href={activityPath(from, to)}
                  name={xp === 0 ? t('past.nobody') : (personOf(winnerId)?.name ?? tActivity('unknownMember'))}
                  picture={personOf(winnerId)?.avatar}
                  hint={days(from, to)}
                  xp={xp}
                />
              ))}
            </ul>
          ) : (
            <p className={NONE}>{t('past.none')}</p>
          )
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** Some rows while they load. */
const RowsSkeleton = ({ count, hasRank = false }: { count: number; hasRank?: boolean }) => (
  <ul className={LIST}>
    {Array.from({ length: count }, (_, index) => (
      <li key={index} className={ROW}>
        {hasRank && <Skeleton className='h-4 w-5 shrink-0' />}
        <Skeleton className='size-8 shrink-0 rounded-full' />
        <span className='flex flex-1 gap-x-3 max-sm:flex-col sm:items-center'>
          <span className='grid flex-1'>
            <span className='flex h-5 items-center'>
              <Skeleton className='h-4 w-28' />
            </span>
            <span className='flex h-4 items-center'>
              <Skeleton className='h-3 w-36' />
            </span>
          </span>
          <span className='flex h-4 items-center'>
            <Skeleton className='h-3 w-14 sm:h-4' />
          </span>
        </span>
      </li>
    ))}
  </ul>
);

/** A round while it loads. */
export function RoundSkeleton() {
  const t = useTranslations('roundsPage');
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back.rounds') }} />
      <Layout
        idOf={(key) => key}
        nowHint={<span className='block h-5' />}
        activity={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
        now={<RowsSkeleton count={TOP_PLACES} hasRank />}
        controls={{
          name: <SelectSkeleton />,
          length: <SelectSkeleton />,
          role: <SelectSkeleton />,
          announce: <SwitchSkeleton />,
          message: <SelectSkeleton />,
          delete: <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />,
        }}
        // As long as what it says until a channel is picked
        announceHint={<span className='animate-pulse rounded-md bg-muted text-transparent'>{t('announce.noChannel')}</span>}
        past={<RowsSkeleton count={LOADING_ROUNDS} />}
      />
    </div>
  );
}
