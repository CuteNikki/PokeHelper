'use client';

import type { RoundLength, RoundLimits, RoundUnit } from 'bot/api';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import { NumberInput } from '@/components/settings/target-list';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { isRoundLength, ROUND_UNITS } from '@/lib/rounds';

interface LengthFieldsProps {
  id: string;
  length: RoundLength;
  limits: RoundLimits;
  className?: string;
  onChange: (length: RoundLength) => void;
}

/** How long a round is: a number, and of what. */
export function LengthFields({ id, length, limits, className, onChange }: LengthFieldsProps) {
  const t = useTranslations('roundsPage.length');
  const { every, unit } = length;
  return (
    <div className={cn('flex gap-2', className)}>
      <NumberInput id={id} label={t('label')} value={every} isValid={isRoundLength(length, limits)} onChange={(value) => onChange({ every: value, unit })} />
      <Select value={unit} onValueChange={(value) => onChange({ every, unit: value as RoundUnit })}>
        <SelectTrigger aria-label={t('unit')} className='min-w-0 flex-1'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ROUND_UNITS.map((entry) => (
            <SelectItem key={entry} value={entry}>
              {t(`units.${entry}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
