'use client';

import type { BlacklistEnding, BlacklistKind, BlacklistPerson, BlacklistSummary } from 'bot/api';
import { cn } from 'cn';
import { type LucideIcon, Server, UserRound } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';

import { type EndMode, EndInput } from '@/components/giveaways/end-input';
import { useTimeZone } from '@/components/local-time';
import { ItemRow, type Tone } from '@/components/settings/item-list';
import { Field, FieldLabel } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { blacklistPath } from '@/lib/pages';

export const KIND_ICONS: Record<BlacklistKind, LucideIcon> = { user: UserRound, server: Server };

/** How an entry is: on, on with an appeal nobody answered yet, ran out, or ended early, and how. */
export type EntryState = 'active' | 'appealWaiting' | 'ranOut' | BlacklistEnding;

export function entryStateOf({ endedAt, ending, expiresAt, appealedAt, appealDeniedAt }: BlacklistSummary, now: number): EntryState {
  if (endedAt !== null) return ending ?? 'lifted';
  if (expiresAt !== null && expiresAt <= now) return 'ranOut';
  return appealedAt !== null && appealDeniedAt === null ? 'appealWaiting' : 'active';
}

export const isRunning = (state: EntryState) => state === 'active' || state === 'appealWaiting';

const TONES: Record<EntryState, Tone> = { active: 'bad', appealWaiting: 'open', appealed: 'good', lifted: 'idle', replaced: 'idle', ranOut: 'idle' };

/** Who or what an entry is about, by name, or by ID when nobody knows it. */
export const targetNameOf = ({ kind, targetId, serverName }: BlacklistSummary, people: BlacklistPerson[]) =>
  (kind === 'server' ? serverName : people.find((person) => person.id === targetId)?.name) ?? targetId;

/** An entry in a list, which opens its page. */
export function EntryRow({ entry, people, now }: { entry: BlacklistSummary; people: BlacklistPerson[]; now: number }) {
  const t = useTranslations('blacklistPage');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const date = (time: number) => format.dateTime(time, { dateStyle: 'medium', timeZone });
  const state = entryStateOf(entry, now);
  const moderator = entry.moderatorId && (people.find((person) => person.id === entry.moderatorId)?.name ?? entry.moderatorId);
  const details = [
    date(entry.createdAt),
    moderator && t('list.by', { name: moderator }),
    isRunning(state) && (entry.expiresAt === null ? t('forGood') : t('list.until', { date: date(entry.expiresAt) })),
    isRunning(state) && entry.appealDeniedAt !== null && t('list.appealDenied'),
    entry.reason ?? t('noReason'),
  ].filter(Boolean);
  return (
    <ItemRow
      href={blacklistPath(entry.id)}
      icon={KIND_ICONS[entry.kind]}
      iconLabel={t(`kinds.${entry.kind}`)}
      name={t('list.name', { number: entry.number, name: targetNameOf(entry, people) })}
      hint={details.join(' · ')}
      state={{ tone: TONES[state], label: t(`states.${state}`) }}
    />
  );
}

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
/** What the duration starts as. */
const START_MINUTES = 7 * 24 * 60;

/** When an entry runs out, while it's picked in a dialog: after a duration, at a date, or never. */
export function useEndPicker(maxDays: number) {
  const [mode, setMode] = useState<EndMode>('duration');
  const [minutes, setMinutes] = useState(START_MINUTES);
  const [endsAt, setEndsAt] = useState(Number.NaN);
  const [forGood, setForGood] = useState(false);
  const [openedAt, setOpenedAt] = useState(0);

  const endAt = (now: number) => (mode === 'duration' ? now + minutes * MINUTE : endsAt);
  const isValidAt = (now: number) => forGood || (endAt(now) > now && endAt(now) - now <= maxDays * DAY);

  return {
    mode,
    setMode,
    minutes,
    setMinutes,
    endsAt,
    setEndsAt,
    forGood,
    setForGood,
    isValid: isValidAt(openedAt),
    /** Start over once the dialog opens, from when it runs out now, if it does. */
    open(expiresAt: number | null = null) {
      setOpenedAt(Date.now());
      setMode('duration');
      setMinutes(START_MINUTES);
      setEndsAt(expiresAt ?? Number.NaN);
      setForGood(false);
    },
    /** What's picked, null for good, counted from now, as the dialog may have been open a while. Undefined for a date that passed by now. */
    read(): number | null | undefined {
      const now = Date.now();
      if (!isValidAt(now)) {
        setOpenedAt(now);
        return undefined;
      }
      return forGood ? null : endAt(now);
    },
  };
}

export function EndPicker({ id, picker }: { id: string; picker: ReturnType<typeof useEndPicker> }) {
  const t = useTranslations('blacklistPage');
  return (
    <div className='grid grid-cols-1 gap-3'>
      <Field orientation='horizontal'>
        <FieldLabel htmlFor={`${id}-forGood`}>{t('forGood')}</FieldLabel>
        <Switch id={`${id}-forGood`} checked={picker.forGood} onCheckedChange={picker.setForGood} />
      </Field>
      {/* Unseen instead of gone, so the dialog keeps its height */}
      <div className={cn(picker.forGood && 'invisible')}>
        <EndInput
          id={`${id}-end`}
          label={t('end.label')}
          from='now'
          mode={picker.mode}
          onMode={picker.setMode}
          duration={picker.minutes}
          endsAt={picker.endsAt}
          isValid={picker.isValid}
          onDuration={picker.setMinutes}
          onEndsAt={picker.setEndsAt}
        />
      </div>
    </div>
  );
}
