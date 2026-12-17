'use client';

import type { ReminderRepeatName } from 'bot/api';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export const REPEATS: ReminderRepeatName[] = ['daily', 'weekly', 'monthly', 'yearly'];
/** The value of not repeating in the select, which has to be a text. */
const ONCE = 'once' as const;

/** How wide the date and time fields are, as wide as the browser shows them. */
const DATE_WIDTH = 'w-40';
const TIME_WIDTH = 'w-28';

export function DateField({ id, value, onChange }: { id: string; value: string; onChange: (date: string) => void }) {
  const t = useTranslations('me.reminder');
  return <Input id={id} type='date' aria-label={t('date.label')} value={value} className={DATE_WIDTH} onChange={(event) => onChange(event.target.value)} />;
}

export function TimeField({ id, value, onChange }: { id: string; value: string; onChange: (time: string) => void }) {
  const t = useTranslations('me.reminder');
  return <Input id={id} type='time' aria-label={t('time.label')} value={value} className={TIME_WIDTH} onChange={(event) => onChange(event.target.value)} />;
}

export function RepeatSelect({
  id,
  value,
  className,
  onChange,
}: {
  id: string;
  value: ReminderRepeatName | null;
  className?: string;
  onChange: (repeat: ReminderRepeatName | null) => void;
}) {
  const t = useTranslations('me.reminder.repeat');
  return (
    <Select value={value ?? ONCE} onValueChange={(picked) => onChange(picked === ONCE ? null : (picked as ReminderRepeatName))}>
      <SelectTrigger id={id} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {[ONCE, ...REPEATS].map((repeat) => (
          <SelectItem key={repeat} value={repeat}>
            {t(repeat)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
