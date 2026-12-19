'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';

/** The parts a duration is typed in, by how many minutes each is, the biggest first. */
const UNITS = { days: 24 * 60, hours: 60, minutes: 1 } as const;
type Unit = keyof typeof UNITS;
const UNIT_KEYS = Object.keys(UNITS) as Unit[];
type Parts = Record<Unit, string>;

const EMPTY: Parts = { days: '', hours: '', minutes: '' };

/** A part as typed: empty is none of it, anything but a whole number isn't one. */
const amountOf = (text: string) => {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
};

/** The minutes the parts add up to, null when they're all empty, and NaN when one isn't a number. */
const minutesOf = (parts: Parts): number | null => {
  if (UNIT_KEYS.every((unit) => !parts[unit].trim())) return null;
  return UNIT_KEYS.reduce((total, unit) => total + amountOf(parts[unit]) * UNITS[unit], 0);
};

/** A duration split into days, hours and minutes, with the parts that are none left empty. */
const partsOf = (minutes: number | null): Parts => {
  if (minutes === null || !Number.isFinite(minutes)) return EMPTY;
  let rest = Math.max(0, Math.round(minutes));
  const parts = { ...EMPTY };
  for (const unit of UNIT_KEYS) {
    const amount = Math.floor(rest / UNITS[unit]);
    rest -= amount * UNITS[unit];
    parts[unit] = amount ? String(amount) : '';
  }
  return parts;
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

/** A duration in days, hours and minutes, any of which can be left empty. */
export function DurationInput({ id, label, value, isValid, isOptional = false, onChange }: DurationInputProps) {
  const t = useTranslations('pickers.units');
  const [parts, setParts] = useState<Parts>(() => partsOf(value));
  const valueOf = (typed: Parts) => minutesOf(typed) ?? (isOptional ? null : Number.NaN);
  // What was typed, like 90 minutes, until the duration is changed from elsewhere, like by discarding the changes
  const shown = Object.is(valueOf(parts), value) ? parts : partsOf(value);

  return (
    <div className='flex shrink-0 gap-2'>
      {UNIT_KEYS.map((unit, index) => (
        <InputGroup key={unit} className='w-18 shrink-0'>
          <InputGroupInput
            id={index === 0 ? id : undefined}
            inputMode='numeric'
            placeholder='0'
            aria-label={`${label}: ${t(unit)}`}
            aria-invalid={!isValid || Number.isNaN(amountOf(shown[unit]))}
            value={shown[unit]}
            // Right beside its unit, so they read as one, like 2 d
            className='pr-px! text-right'
            onChange={(event) => {
              const typed = { ...shown, [unit]: event.target.value };
              setParts(typed);
              onChange(valueOf(typed));
            }}
          />
          <InputGroupAddon align='inline-end'>{t(`short.${unit}`)}</InputGroupAddon>
        </InputGroup>
      ))}
    </div>
  );
}

/** Whether a duration is a whole number of minutes in a range, or none where that's allowed. */
export const isDuration = (minutes: number | null, { min, max }: { min: number; max: number }, isOptional = false) =>
  minutes === null ? isOptional : Number.isInteger(minutes) && minutes >= min && minutes <= max;
