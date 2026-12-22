'use client';

import type { ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { IconButton } from '@/components/editor/icon-button';
import { type TargetKind, TargetName, TargetPicker, useTargetText } from '@/components/settings/targets';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { toggled } from '@/lib/lists';

interface ListProps {
  kind: TargetKind;
  server: ServerAnswer;
  max: number;
}

/** How many there are of the most there can be, at the end of a list. */
export function Count({ count, max }: { count: number; max: number }) {
  const t = useTranslations('pickers');
  return <span className='ml-auto shrink-0 text-xs text-muted-foreground tabular-nums'>{t('count', { count, max })}</span>;
}

interface TargetListProps extends ListProps {
  ids: string[];
  /** Whether only roles that can be given are offered. */
  givable?: boolean;
  onChange: (ids: string[]) => void;
}

/** Several channels or roles, added with a picker. */
export function TargetList({ kind, server, max, ids, givable, onChange }: TargetListProps) {
  const t = useTranslations('pickers');
  const nameOf = useTargetText(kind, server);
  const toggle = (id: string) => onChange(toggled(ids, id));
  return (
    <div className='flex flex-wrap items-center gap-2'>
      {ids.map((id) => (
        <span key={id} className='flex h-7 max-w-full min-w-0 items-center gap-1 rounded-lg border bg-muted/40 pl-2 text-sm'>
          <TargetName kind={kind} id={id} server={server} />
          <IconButton icon={X} size='icon-xs' label={t('removeNamed', { name: nameOf(id) })} onClick={() => toggle(id)} />
        </span>
      ))}
      <TargetPicker kind={kind} server={server} picked={ids} max={max} givable={givable} onToggle={toggle} />
      <Count count={ids.length} max={max} />
    </div>
  );
}

/** The number typed, with a comma or a point for decimals, or NaN for anything else. */
const parse = (text: string) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(',', '.')) : NaN);

interface NumberInputProps {
  id?: string;
  label: string;
  value: number;
  isValid: boolean;
  /** Short text in front of or after the number, which says what it does. */
  prefix?: string;
  suffix?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

/** A small field for a number, in the page's language. What isn't one is NaN. */
export function NumberInput({ id, label, value, isValid, prefix, suffix, disabled, onChange }: NumberInputProps) {
  const format = new Intl.NumberFormat(useLocale(), { useGrouping: false });
  const written = Number.isNaN(value) ? '' : format.format(value);
  const [text, setText] = useState(written);
  // What was typed, until the number is changed from elsewhere, like by discarding the changes
  const shown = Object.is(parse(text), value) ? text : written;
  return (
    <InputGroup className={cn('shrink-0', suffix ? 'w-20' : 'w-28')}>
      {prefix && <InputGroupAddon>{prefix}</InputGroupAddon>}
      <InputGroupInput
        id={id}
        inputMode='decimal'
        aria-label={label}
        aria-invalid={!isValid}
        disabled={disabled}
        value={shown}
        // Right beside what follows it, so they read as one, like 2x
        className={cn(suffix && 'pr-px! text-right')}
        onChange={(event) => {
          setText(event.target.value);
          onChange(parse(event.target.value));
        }}
      />
      {suffix && <InputGroupAddon align='inline-end'>{suffix}</InputGroupAddon>}
    </InputGroup>
  );
}

export interface Entry {
  id: string;
  value: number;
}

interface EntryListProps extends ListProps {
  entries: Entry[];
  /** Whether only roles that can be given are offered. */
  givable?: boolean;
  /** The number a new one starts with. */
  initial: number;
  isValid: (value: number) => boolean;
  /** What the number is, for screen readers. */
  valueLabel: string;
  prefix?: string;
  suffix?: string;
  onChange: (entries: Entry[]) => void;
}

/** Channels or roles that each have a number, like a multiplier. */
export function EntryList({ kind, server, max, entries, givable, initial, isValid, valueLabel, prefix, suffix, onChange }: EntryListProps) {
  const t = useTranslations('pickers');
  const nameOf = useTargetText(kind, server);
  const remove = (id: string) => onChange(entries.filter((entry) => entry.id !== id));
  return (
    <div className='grid grid-cols-1 gap-2'>
      {entries.length > 0 && (
        <ul className='grid grid-cols-1 divide-y rounded-xl border'>
          {entries.map((entry) => (
            // On phones the name has a line of its own, as it would be cut off after a few letters beside the number
            <li key={entry.id} className='flex items-center gap-2 py-2 pr-2 pl-3 text-sm max-sm:flex-wrap max-sm:justify-between'>
              <span className='min-w-0 max-sm:w-full sm:flex-1'>
                <TargetName kind={kind} id={entry.id} server={server} />
              </span>
              <NumberInput
                label={`${nameOf(entry.id)}: ${valueLabel}`}
                value={entry.value}
                isValid={isValid(entry.value)}
                prefix={prefix}
                suffix={suffix}
                onChange={(value) => onChange(entries.map((other) => (other.id === entry.id ? { ...other, value } : other)))}
              />
              <IconButton icon={X} label={t('removeNamed', { name: nameOf(entry.id) })} onClick={() => remove(entry.id)} />
            </li>
          ))}
        </ul>
      )}
      <div className='flex items-center gap-2'>
        <TargetPicker
          kind={kind}
          server={server}
          picked={entries.map(({ id }) => id)}
          max={max}
          givable={givable}
          onToggle={(id) => (entries.some((entry) => entry.id === id) ? remove(id) : onChange([...entries, { id, value: initial }]))}
        />
        <Count count={entries.length} max={max} />
      </div>
    </div>
  );
}
