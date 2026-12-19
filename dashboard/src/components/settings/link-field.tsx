import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface LinkFieldProps {
  value: string;
  /** Whether it only keeps its room, while another field is in its place. */
  isUnseen?: boolean;
  /** Beside the input, like a button to pick what's done on the message. */
  children?: React.ReactNode;
  onChange: (link: string) => void;
}

/** The link of a message that's already there, like one that gets a role menu's or a giveaway's reactions. */
export function LinkField({ value, isUnseen = false, children, onChange }: LinkFieldProps) {
  const t = useTranslations('pickers.messageLink');
  const id = useId();
  return (
    <Field className={cn('gap-1.5', isUnseen && 'invisible')}>
      <FieldLabel htmlFor={id}>{t('label')}</FieldLabel>
      <div className='flex gap-2'>
        <Input
          id={id}
          type='url'
          value={value}
          placeholder='https://discord.com/channels/...'
          autoComplete='off'
          onChange={(event) => onChange(event.target.value)}
        />
        {children}
      </div>
      <FieldDescription>{t('hint')}</FieldDescription>
    </Field>
  );
}
