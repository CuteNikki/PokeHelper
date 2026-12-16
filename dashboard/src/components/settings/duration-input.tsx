'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { NumberInput } from '@/components/settings/target-list';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** The units a duration is typed in, by how many minutes each is. */
const UNITS = { minutes: 1, hours: 60, days: 24 * 60 } as const;
type Unit = keyof typeof UNITS;

/** The biggest unit a duration is a whole number of, so 2 days shows as that rather than 2880 minutes. */
const unitOf = (minutes: number | null): Unit => {
  if (minutes === null || Number.isNaN(minutes)) return 'days';
  if (minutes % UNITS.days === 0) return 'days';
  return minutes % UNITS.hours === 0 ? 'hours' : 'minutes';
};

interface DurationInputProps {
  id?: string;
  label: string;
  /** In minutes. Null for none, where that's allowed, and NaN for what isn't a duration. */
  value: number | null;
  isValid: boolean;
  /** Whether it can be left empty, which is none. */
  isOptional?: boolean;
  onChange: (minutes: number | null) => void;
}

/** A duration: a number and its unit, in minutes. */
export function DurationInput({ id, label, value, isValid, isOptional = false, onChange }: DurationInputProps) {
  const t = useTranslations('pickers.units');
  const [unit, setUnit] = useState<Unit>(() => unitOf(value));
  const amount = value === null ? Number.NaN : value / UNITS[unit];
  const minutesOf = (number: number, of: Unit) => {
    if (Number.isNaN(number)) return isOptional ? null : Number.NaN;
    return number * UNITS[of];
  };

  return (
    <div className='flex shrink-0 gap-2'>
      <NumberInput id={id} label={label} value={amount} isValid={isValid} onChange={(number) => onChange(minutesOf(number, unit))} />
      <Select
        value={unit}
        onValueChange={(picked) => {
          setUnit(picked as Unit);
          // The number stays, in the other unit, like 2 hours to 2 days
          if (!Number.isNaN(amount)) onChange(minutesOf(amount, picked as Unit));
        }}
      >
        <SelectTrigger className='w-28' aria-label={t('label')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(UNITS) as Unit[]).map((entry) => (
            <SelectItem key={entry} value={entry}>
              {t(entry)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Whether a duration is a whole number of minutes in a range, or none where that's allowed. */
export const isDuration = (minutes: number | null, { min, max }: { min: number; max: number }, isOptional = false) =>
  minutes === null ? isOptional : Number.isInteger(minutes) && minutes >= min && minutes <= max;
