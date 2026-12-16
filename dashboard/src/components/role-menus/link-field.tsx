import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface LinkFieldProps {
  value: string;
  /** Whether it only keeps its room, while another field is in its place. */
  isUnseen?: boolean;
  onChange: (link: string) => void;
}

/** The link of the message that gets a menu's reactions. */
export function LinkField({ value, isUnseen = false, onChange }: LinkFieldProps) {
  const t = useTranslations('roleMenusPage.link');
  const id = useId();
  return (
    <Field className={cn('gap-1.5', isUnseen && 'invisible')}>
      <FieldLabel htmlFor={id}>{t('label')}</FieldLabel>
      <Input
        id={id}
        type='url'
        value={value}
        placeholder='https://discord.com/channels/...'
        autoComplete='off'
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldDescription>{t('hint')}</FieldDescription>
    </Field>
  );
}
