'use client';

import { cn } from 'cn';
import { AtSign, Bold, Braces, CalendarClock, Italic, Plus, Smile, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef } from 'react';

import { ButtonFields } from '@/components/editor/button-fields';
import { EmojiPicker } from '@/components/editor/emoji-picker';
import { FormatMenu } from '@/components/editor/format-menu';
import { IconButton } from '@/components/editor/icon-button';
import { MentionPicker } from '@/components/editor/mention-picker';
import { PictureField } from '@/components/editor/picture-field';
import { TimePicker } from '@/components/editor/time-picker';
import { type TextActions, TextField } from '@/components/editor/text-field';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { type Block, MAX_BUTTONS, MAX_PICTURES, MAX_TEXT, newButton, newPicture } from '@/lib/message';
import { wrap } from '@/lib/markdown-edit';
import type { MessageData } from '@/lib/placeholders';

const replaceById = <T extends { id: string }>(list: T[], changed: T) => list.map((entry) => (entry.id === changed.id ? changed : entry));
const withoutId = <T extends { id: string }>(list: T[], id: string) => list.filter((entry) => entry.id !== id);

interface BlockFieldsProps {
  block: Block;
  data: MessageData;
  /** What a text says that wasn't changed. */
  defaultText: string;
  /** How long all texts of the message are together, which Discord limits. */
  textLength: number;
  /** Whether its first field takes the focus, as it was just added. */
  autoFocus: boolean;
  onChange: (block: Block) => void;
}

/** Everything a block has, to change it. */
export function BlockFields({ block, data, defaultText, textLength, autoFocus, onChange }: BlockFieldsProps) {
  const t = useTranslations('editor');
  switch (block.type) {
    case 'text':
      return <TextFields block={block} data={data} defaultText={defaultText} textLength={textLength} autoFocus={autoFocus} onChange={onChange} />;
    case 'pictures':
      return (
        <div className='flex flex-col gap-2'>
          {block.pictures.map((picture, index) => (
            <PictureField
              key={picture.id}
              picture={picture}
              data={data}
              label={t('pictures.number', { number: index + 1 })}
              onChange={(changed) => onChange({ ...block, pictures: replaceById(block.pictures, changed) })}
            >
              <IconButton icon={Trash2} label={t('pictures.remove')} onClick={() => onChange({ ...block, pictures: withoutId(block.pictures, picture.id) })} />
            </PictureField>
          ))}
          <Button
            variant='outline'
            size='sm'
            className='self-start'
            disabled={block.pictures.length >= MAX_PICTURES}
            onClick={() => onChange({ ...block, pictures: [...block.pictures, newPicture('')] })}
          >
            <Plus />
            {t('pictures.add')}
          </Button>
        </div>
      );
    case 'divider':
      return <DividerFields block={block} onChange={onChange} />;
    case 'buttons':
      return (
        <div className='flex flex-col gap-3'>
          {block.buttons.map((button, index) => (
            <div key={button.id} className='flex flex-col gap-3 rounded-lg border p-3'>
              <div className='flex items-center justify-between gap-2'>
                <span className='text-sm font-medium'>{t('buttons.number', { number: index + 1 })}</span>
                <IconButton icon={Trash2} label={t('buttons.remove')} onClick={() => onChange({ ...block, buttons: withoutId(block.buttons, button.id) })} />
              </div>
              <ButtonFields button={button} data={data} onChange={(changed) => onChange({ ...block, buttons: replaceById(block.buttons, changed) })} />
            </div>
          ))}
          <Button
            variant='outline'
            size='sm'
            className='self-start'
            disabled={block.buttons.length >= MAX_BUTTONS}
            onClick={() => onChange({ ...block, buttons: [...block.buttons, newButton(t('buttons.new'))] })}
          >
            <Plus />
            {t('buttons.add')}
          </Button>
        </div>
      );
  }
}

/** What can be beside a text, by its name in editor.text. */
const BESIDE = { none: 'besideNothing', picture: 'besidePicture', button: 'besideButton' } as const;

function TextFields({ block, data, defaultText, textLength, autoFocus, onChange }: BlockFieldsProps & { block: Extract<Block, { type: 'text' }> }) {
  const t = useTranslations('editor');
  const locale = useLocale();
  const id = useId();
  const actions = useRef<TextActions>(null);
  const text = block.text ?? defaultText;
  const { accessory } = block;
  // The text keeps the cursor and what's selected in it while its buttons are used
  const keepFocus = (event: React.MouseEvent) => event.preventDefault();

  function setBeside(value: string) {
    if (value === 'picture') onChange({ ...block, accessory: { type: 'picture', picture: newPicture('{user.avatar}') } });
    else if (value === 'button') onChange({ ...block, accessory: { type: 'button', button: newButton(t('buttons.new')) } });
    else onChange({ ...block, accessory: null });
  }

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-col gap-1.5'>
        <div role='toolbar' aria-label={t('text.toolbar')} className='flex max-sm:-mx-1 sm:gap-0.5'>
          <IconButton icon={Bold} label={t('text.bold')} onMouseDown={keepFocus} onClick={() => actions.current?.edit((...at) => wrap(...at, '**'))} />
          <IconButton icon={Italic} label={t('text.italic')} onMouseDown={keepFocus} onClick={() => actions.current?.edit((...at) => wrap(...at, '*'))} />
          <FormatMenu onFormat={(change) => actions.current?.edit(change)} />
          <IconButton icon={Braces} label={t('text.placeholder')} onMouseDown={keepFocus} onClick={() => actions.current?.insert('{')} />
          {/* The server's emoji are written by name, like mentions, and turned into the emoji when it's saved */}
          <EmojiPicker emojis={data.server.emojis} keepFocus onPick={(emoji) => actions.current?.insert(typeof emoji === 'string' ? emoji : `:${emoji.name}:`)}>
            <IconButton icon={Smile} label={t('text.emoji')} onMouseDown={keepFocus} />
          </EmojiPicker>
          {/* Written by name too, as Discord shows the mentions' IDs nowhere */}
          <MentionPicker server={data.server} onPick={(mention) => actions.current?.insert(mention)}>
            <IconButton icon={AtSign} label={t('text.mention')} onMouseDown={keepFocus} />
          </MentionPicker>
          <TimePicker onPick={(timestamp) => actions.current?.insert(timestamp)}>
            <IconButton icon={CalendarClock} label={t('text.time')} onMouseDown={keepFocus} />
          </TimePicker>
        </div>
        <div className='relative rounded-lg border border-input px-2.5 pt-2 pb-6 text-base transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:text-sm dark:bg-input/30'>
          <TextField
            ref={actions}
            text={text}
            data={data}
            autoFocus={autoFocus}
            onChange={(changed) => onChange({ ...block, text: changed === defaultText ? null : changed })}
          />
          <span className={cn('absolute right-2.5 bottom-1.5 text-xs text-muted-foreground tabular-nums', textLength > MAX_TEXT && 'text-destructive')}>
            {textLength.toLocaleString(locale)}/{MAX_TEXT.toLocaleString(locale)}
            <span className='sr-only'> {t('text.length')}</span>
          </span>
        </div>
        {block.text === null && <FieldDescription>{t.rich('text.default', { code: (brace) => <kbd>{brace}</kbd> })}</FieldDescription>}
      </div>
      <Field orientation='horizontal'>
        <FieldLabel htmlFor={`${id}-beside`}>{t('text.beside')}</FieldLabel>
        <Select value={accessory?.type ?? 'none'} onValueChange={setBeside}>
          <SelectTrigger id={`${id}-beside`} className='w-36'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(BESIDE).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {t(`text.${label}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {accessory?.type === 'picture' && (
        <PictureField
          picture={accessory.picture}
          data={data}
          label={t('text.besidePictureLabel')}
          onChange={(picture) => onChange({ ...block, accessory: { type: 'picture', picture } })}
        />
      )}
      {accessory?.type === 'button' && (
        <ButtonFields button={accessory.button} data={data} onChange={(button) => onChange({ ...block, accessory: { type: 'button', button } })} />
      )}
    </div>
  );
}

function DividerFields({ block, onChange }: { block: Extract<Block, { type: 'divider' }>; onChange: (block: Block) => void }) {
  const t = useTranslations('editor.divider');
  const id = useId();
  return (
    <div className='flex flex-col gap-4'>
      <Field orientation='horizontal'>
        <FieldLabel htmlFor={`${id}-line`}>{t('line')}</FieldLabel>
        <Switch id={`${id}-line`} checked={block.line} onCheckedChange={(line) => onChange({ ...block, line })} />
      </Field>
      <Field orientation='horizontal'>
        <FieldLabel id={`${id}-spacing`}>{t('spacing')}</FieldLabel>
        <ToggleGroup
          type='single'
          variant='outline'
          aria-labelledby={`${id}-spacing`}
          value={block.spacing}
          onValueChange={(spacing) => spacing && onChange({ ...block, spacing: spacing as typeof block.spacing })}
        >
          <ToggleGroupItem value='small'>{t('small')}</ToggleGroupItem>
          <ToggleGroupItem value='large'>{t('large')}</ToggleGroupItem>
        </ToggleGroup>
      </Field>
    </div>
  );
}
