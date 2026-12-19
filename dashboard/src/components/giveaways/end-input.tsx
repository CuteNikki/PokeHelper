'use client';

import { useTranslations } from 'next-intl';

import { useTimeZone } from '@/components/local-time';
import { DurationInput } from '@/components/settings/duration-input';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/** How an end is set: a duration, from the start or from now, or a date and time. */
export type EndMode = 'duration' | 'date';
const MODES: EndMode[] = ['duration', 'date'];

/** A time as the date and time field shows it, like 2026-12-24T18:00, in the time zone of whoever looks at the page. */
function fieldTextOf(time: number, timeZone: string) {
  if (!Number.isFinite(time)) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

/** The time the field says, in the browser's own time zone, which is the page's, or NaN while it isn't filled in. */
const timeOf = (text: string) => (text ? new Date(text).getTime() : Number.NaN);

interface DateTimeInputProps {
  id?: string;
  label: string;
  /** In milliseconds, NaN for what isn't a time. */
  value: number;
  isValid: boolean;
  onChange: (time: number) => void;
}

/** A date and time, in the time zone of whoever looks at the page. */
function DateTimeInput({ id, label, value, isValid, onChange }: DateTimeInputProps) {
  const timeZone = useTimeZone();
  return (
    <Input
      id={id}
      type='datetime-local'
      aria-label={label}
      aria-invalid={!isValid}
      value={fieldTextOf(value, timeZone)}
      // As wide as the duration's fields, so switching doesn't move anything
      className='w-58'
      onChange={(event) => onChange(timeOf(event.target.value))}
    />
  );
}

interface EndInputProps {
  id?: string;
  label: string;
  /** Whether it's counted from the start, for a draft, or from now, for a running one, which the duration's name says. */
  from: 'start' | 'now';
  mode: EndMode;
  onMode: (mode: EndMode) => void;
  /** In minutes, NaN for what isn't a duration. */
  duration: number;
  /** In milliseconds, NaN for what isn't a time. */
  endsAt: number;
  isValid: boolean;
  onDuration: (minutes: number) => void;
  onEndsAt: (time: number) => void;
}

/** When a giveaway ends: after a duration, or at a date and time. */
export function EndInput({ id, label, from, mode, onMode, duration, endsAt, isValid, onDuration, onEndsAt }: EndInputProps) {
  const t = useTranslations('giveawaysPage.end');
  return (
    <div className='flex flex-col items-start gap-2'>
      <ToggleGroup type='single' variant='outline' size='sm' aria-label={label} value={mode} onValueChange={(value) => value && onMode(value as EndMode)}>
        {MODES.map((entry) => (
          <ToggleGroupItem key={entry} value={entry}>
            {t(entry === 'date' ? 'at' : from === 'start' ? 'for' : 'in')}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {mode === 'duration' ? (
        <DurationInput id={id} label={label} value={duration} isValid={isValid} onChange={(minutes) => onDuration(minutes ?? Number.NaN)} />
      ) : (
        <DateTimeInput id={id} label={label} value={endsAt} isValid={isValid} onChange={onEndsAt} />
      )}
    </div>
  );
}
