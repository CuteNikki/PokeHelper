'use client';

import { cn } from 'cn';
import { ExternalLink, Trash2 } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type ButtonAction, type ButtonColor, MAX_BUTTON_LABEL, MAX_LINK, type MessageButton } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

const COLORS: Record<ButtonColor, { label: string; className: string }> = {
  secondary: { label: 'Grey', className: 'bg-discord-grey text-discord-heading' },
  primary: { label: 'Blue', className: 'bg-discord-blurple text-white' },
  success: { label: 'Green', className: 'bg-discord-green text-white' },
  danger: { label: 'Red', className: 'bg-discord-red text-white' },
};

const ACTIONS = { link: 'Opens a link', role: 'Gives or takes a role' };
const newAction = (type: string): ButtonAction => (type === 'role' ? { type, roleId: '', mode: 'toggle' } : { type: 'link', url: '' });

interface MessageButtonEditorProps {
  button: MessageButton;
  data: MessageData;
  onChange: (button: MessageButton) => void;
  onRemove: () => void;
}

function Option({
  id,
  value,
  options,
  placeholder,
  onChange,
}: {
  id: string;
  value: string;
  options: [string, string][];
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

/** A button in the message. Clicking it asks what it says and does. */
export function MessageButtonEditor({ button, data, onChange, onRemove }: MessageButtonEditorProps) {
  const id = useId();
  const { action } = button;
  // One that's already picked stays in the list, even if it can't be given anymore
  const roles = data.server.roles.filter((role) => role.canGive || (action.type === 'role' && role.id === action.roleId));
  const color = action.type === 'link' ? COLORS.secondary : COLORS[button.color];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type='button'
          className={cn(
            'flex h-8 max-w-full items-center gap-2 rounded-lg px-4 text-sm font-medium outline-none hover:brightness-90 focus-visible:ring-2 focus-visible:ring-ring',
            color.className,
          )}
        >
          <span className='truncate'>{[button.emoji, button.label].filter(Boolean).join(' ') || 'No label'}</span>
          {action.type === 'link' && <ExternalLink className='size-4 shrink-0' />}
        </button>
      </PopoverTrigger>
      <PopoverContent align='start' className='gap-4'>
        <Field className='gap-1.5'>
          <FieldLabel htmlFor={`${id}-label`}>Label</FieldLabel>
          <Input
            id={`${id}-label`}
            value={button.label ?? ''}
            maxLength={MAX_BUTTON_LABEL}
            onChange={(event) => onChange({ ...button, label: event.target.value })}
          />
        </Field>
        <Field className='gap-1.5'>
          <FieldLabel htmlFor={`${id}-action`}>What it does</FieldLabel>
          <Option
            id={`${id}-action`}
            value={action.type}
            options={Object.entries(ACTIONS)}
            onChange={(type) => onChange({ ...button, action: newAction(type) })}
          />
        </Field>
        {action.type === 'link' && (
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-link`}>Link</FieldLabel>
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
              <FieldLabel htmlFor={`${id}-role`}>Role</FieldLabel>
              <Option
                id={`${id}-role`}
                value={action.roleId}
                placeholder='Pick a role'
                options={roles.map((role) => [role.id, role.name])}
                onChange={(roleId) => onChange({ ...button, action: { ...action, roleId } })}
              />
              <FieldDescription>Only roles below the bot&apos;s and yours can be given.</FieldDescription>
            </Field>
            <Field className='gap-1.5'>
              <FieldLabel htmlFor={`${id}-color`}>Color</FieldLabel>
              <Option
                id={`${id}-color`}
                value={button.color}
                options={Object.entries(COLORS).map(([value, { label }]) => [value, label])}
                onChange={(value) => onChange({ ...button, color: value as ButtonColor })}
              />
            </Field>
          </>
        )}
        <Button variant='destructive' onClick={onRemove}>
          <Trash2 />
          Remove button
        </Button>
      </PopoverContent>
    </Popover>
  );
}
