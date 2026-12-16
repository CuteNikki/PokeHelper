'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { ButtonFields } from '@/components/editor/button-fields';
import { IconButton } from '@/components/editor/icon-button';
import { PictureField } from '@/components/editor/picture-field';
import { TextEditor } from '@/components/editor/text-editor';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { type Block, type BlockType, firstSource, MAX_BUTTONS, MAX_PICTURES, newButton, newPicture } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

const replaceById = <T extends { id: string }>(list: T[], changed: T) => list.map((entry) => (entry.id === changed.id ? changed : entry));
const withoutId = <T extends { id: string }>(list: T[], id: string) => list.filter((entry) => entry.id !== id);

/** A block that has something to change, which a slot doesn't. */
export type EditableBlock = Extract<Block, { type: BlockType }>;

interface BlockFieldsProps {
  block: EditableBlock;
  data: MessageData;
  /** What a text says that wasn't changed, or null if each is written. */
  defaultText: string | null;
  /** How long all texts of the message are together, which Discord limits. */
  textLength: number;
  maxText: number;
  /** Whether its first field takes the focus, as it was just added. */
  autoFocus: boolean;
  onChange: (block: Block) => void;
}

/** Everything a block has, to change it. */
export function BlockFields({ block, data, defaultText, textLength, maxText, autoFocus, onChange }: BlockFieldsProps) {
  const t = useTranslations('editor');
  switch (block.type) {
    case 'text':
      return (
        <TextFields block={block} data={data} defaultText={defaultText} textLength={textLength} maxText={maxText} autoFocus={autoFocus} onChange={onChange} />
      );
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
            onClick={() => onChange({ ...block, pictures: [...block.pictures, newPicture(firstSource(data))] })}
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

function TextFields({ block, data, defaultText, textLength, maxText, autoFocus, onChange }: BlockFieldsProps & { block: Extract<Block, { type: 'text' }> }) {
  const t = useTranslations('editor');
  const id = useId();
  const text = block.text ?? defaultText ?? '';
  const { accessory } = block;

  function setBeside(value: string) {
    if (value === 'picture') onChange({ ...block, accessory: { type: 'picture', picture: newPicture(firstSource(data, 'user.avatar')) } });
    else if (value === 'button') onChange({ ...block, accessory: { type: 'button', button: newButton(t('buttons.new')) } });
    else onChange({ ...block, accessory: null });
  }

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-col gap-1.5'>
        <TextEditor
          text={text}
          data={data}
          length={textLength}
          max={maxText}
          lengthLabel={t('text.length')}
          autoFocus={autoFocus}
          onChange={(changed) => onChange({ ...block, text: changed === defaultText ? null : changed })}
        />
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
