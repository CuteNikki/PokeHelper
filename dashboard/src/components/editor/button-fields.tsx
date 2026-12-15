'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useId } from 'react';

import { ButtonEmoji } from '@/components/editor/emoji-picker';
import { RoleName } from '@/components/editor/role-name';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type ButtonAction, type ButtonColor, MAX_BUTTON_LABEL, MAX_LINK, type MessageButton, type RoleMode } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

/** Discord's button colors, in the order they're offered. */
const COLORS: ButtonColor[] = ['secondary', 'primary', 'success', 'danger'];
const ROLE_MODES: RoleMode[] = ['toggle', 'give', 'take'];
const newAction = (type: string): ButtonAction => (type === 'role' ? { type, roleId: '', mode: 'toggle' } : { type: 'link', url: '' });

function Option({
  id,
  value,
  options,
  placeholder,
  onChange,
}: {
  id: string;
  value: string;
  options: [string, ReactNode][];
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className='w-full'>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map(([option, label]) => (
          <SelectItem key={option} value={option}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** What a button says and does. */
export function ButtonFields({ button, data, onChange }: { button: MessageButton; data: MessageData; onChange: (button: MessageButton) => void }) {
  const t = useTranslations('editor.buttons');
  const id = useId();
  const { action } = button;
  // One that's already picked stays in the list, even if it can't be given anymore
  const roles = data.server.roles.filter((role) => role.canGive || (action.type === 'role' && role.id === action.roleId));

  return (
    <div className='grid gap-4 sm:grid-cols-2'>
      <Field className='gap-1.5'>
        <FieldLabel htmlFor={`${id}-label`}>{t('label')}</FieldLabel>
        <InputGroup>
          <InputGroupAddon>
            <ButtonEmoji value={button.emoji} emojis={data.server.emojis} onChange={(emoji) => onChange({ ...button, emoji })} />
          </InputGroupAddon>
          <InputGroupInput
            id={`${id}-label`}
            value={button.label ?? ''}
            maxLength={MAX_BUTTON_LABEL}
            onChange={(event) => onChange({ ...button, label: event.target.value })}
          />
        </InputGroup>
      </Field>
      <Field className='gap-1.5'>
        <FieldLabel htmlFor={`${id}-action`}>{t('action')}</FieldLabel>
        <Option
          id={`${id}-action`}
          value={action.type}
          options={[
            ['link', t('actionLink')],
            ['role', t('actionRole')],
          ]}
          onChange={(type) => onChange({ ...button, action: newAction(type) })}
        />
      </Field>
      {action.type === 'link' && (
        <Field className='gap-1.5 sm:col-span-2'>
          <FieldLabel htmlFor={`${id}-link`}>{t('link')}</FieldLabel>
          <Input
            id={`${id}-link`}
            type='url'
            value={action.url}
            maxLength={MAX_LINK}
            placeholder='https://example.com'
            onChange={(event) => onChange({ ...button, action: { type: 'link', url: event.target.value } })}
          />
        </Field>
      )}
      {action.type === 'role' && (
        <>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-role`}>{t('role')}</FieldLabel>
            <Option
              id={`${id}-role`}
              value={action.roleId}
              placeholder={t('pickRole')}
              options={roles.map((role) => [role.id, <RoleName key={role.id} role={role} />])}
              onChange={(roleId) => onChange({ ...button, action: { ...action, roleId } })}
            />
            <FieldDescription>{t('roleHint')}</FieldDescription>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-mode`}>{t('mode')}</FieldLabel>
            <Option
              id={`${id}-mode`}
              value={action.mode}
              options={ROLE_MODES.map((mode) => [mode, t(`modes.${mode}`)])}
              onChange={(mode) => onChange({ ...button, action: { ...action, mode: mode as RoleMode } })}
            />
            <FieldDescription>{t(`modeHints.${action.mode}`)}</FieldDescription>
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-color`}>{t('color')}</FieldLabel>
            <Option
              id={`${id}-color`}
              value={button.color}
              options={COLORS.map((color) => [color, t(`colors.${color}`)])}
              onChange={(value) => onChange({ ...button, color: value as ButtonColor })}
            />
          </Field>
        </>
      )}
    </div>
  );
}
