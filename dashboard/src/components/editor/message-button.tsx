'use client';

import { cn } from 'cn';
import { Trash2 } from 'lucide-react';
import { useId } from 'react';

import { ExternalIcon } from '@/components/editor/discord-icons';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type ButtonAction, type ButtonColor, MAX_BUTTON_LABEL, MAX_LINK, type MessageButton } from '@/lib/message';
import { emojiImage, type Names } from '@/lib/discord/markdown';
import type { MessageData } from '@/lib/placeholders';

/** Each color's name, by Discord's class for it. */
const COLORS: Record<ButtonColor, string> = { secondary: 'Grey', primary: 'Blue', success: 'Green', danger: 'Red' };

const ACTIONS = { link: 'Opens a link', role: 'Gives or takes a role' };
const newAction = (type: string): ButtonAction => (type === 'role' ? { type, roleId: '', mode: 'toggle' } : { type: 'link', url: '' });

interface MessageButtonEditorProps {
  button: MessageButton;
  data: MessageData;
  names: Names;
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
export function MessageButtonEditor({ button, data, names, onChange, onRemove }: MessageButtonEditorProps) {
  const id = useId();
  const { action } = button;
  // One that's already picked stays in the list, even if it can't be given anymore
  const roles = data.server.roles.filter((role) => role.canGive || (action.type === 'role' && role.id === action.roleId));
  // Discord makes link buttons grey
  const color = action.type === 'link' ? 'secondary' : button.color;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          data-site-ui
          type='button'
          className={cn('button', color, 'cursor-pointer outline-none hover:brightness-90 focus-visible:ring-2 focus-visible:ring-ring')}
        >
          {/* Made by the same markdown code as the text, which escapes what it's given */}
          {button.emoji && <span className='contents' dangerouslySetInnerHTML={{ __html: emojiImage(button.emoji, names) }} />}
          {(button.label || !button.emoji) && <span className='label'>{button.label || 'No label'}</span>}
          {action.type === 'link' && <ExternalIcon />}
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
                options={Object.entries(COLORS)}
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
