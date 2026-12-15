'use client';

import { cn } from 'cn';
import { ArrowDown, ArrowUp, Bold, Braces, ImagePlus, Italic, LayoutTemplate, Minus, Plus, SquareMousePointer, Trash2, UnfoldVertical } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WelcomeAnswer } from 'bot/api';
import { toast } from 'sonner';

import { AddMenu } from '@/components/editor/add-menu';
import { ColorPicker, toHex } from '@/components/editor/color-picker';
import { IconButton } from '@/components/editor/icon-button';
import { Markdown } from '@/components/editor/markdown';
import { MessageButtonEditor } from '@/components/editor/message-button';
import { PictureButton } from '@/components/editor/picture-button';
import { type TextActions, TextField } from '@/components/editor/text-field';
import { LocalTime } from '@/components/local-time';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
  type Block,
  type BlockType,
  examplesFor,
  MAX_BUTTONS,
  MAX_PICTURES,
  type MessageContent,
  type MessageKind,
  newBlock,
  newButton,
  newPicture,
} from '@/lib/message';
import { namesToMentions } from '@/lib/mentions';
import { fillPlaceholders, type MessageData } from '@/lib/placeholders';

interface MessageEditorProps {
  data: MessageData;
  kind: MessageKind;
  content: MessageContent;
  /** What the bot uses where nothing was picked. */
  defaults: WelcomeAnswer['defaults'];
  caption: string;
  onChange: (content: MessageContent) => void;
  /** Shown under the message. */
  children: React.ReactNode;
}

/** What a click may land on without ending what's being edited: a block, or a menu, select or popover it opened. */
const KEEPS_SELECTION = '[data-block], [data-radix-popper-content-wrapper], [data-slot=select-content]';

const replaceById = <T extends { id: string }>(list: T[], changed: T) => list.map((entry) => (entry.id === changed.id ? changed : entry));
const withoutId = <T extends { id: string }>(list: T[], id: string) => list.filter((entry) => entry.id !== id);

/**
 * The message as Discord shows it, which is also where it's changed: clicking a part selects it and shows what can be done with it.
 * A text is shown filled in, and as it was written while it's selected.
 */
export function MessageEditor({ data, kind, content, defaults, caption, onChange, children }: MessageEditorProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const textActions = useRef<TextActions>(null);
  const { blocks } = content;

  useEffect(() => {
    let isKept = false;
    // Where it was pressed counts, as a select is closed by the time of the click, which then lands on what's behind it
    const press = (event: PointerEvent) => {
      isKept = event.composedPath().some((target) => target instanceof Element && target.matches(KEEPS_SELECTION));
    };
    // After the click did its job, as the message can change its height when nothing is selected anymore.
    // Keys also cause clicks, which have no position and nothing pressed before them
    const deselect = (event: MouseEvent) => {
      if (event.detail > 0 && !isKept) setSelectedId(null);
    };
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('click', deselect);
    return () => {
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('click', deselect);
    };
  }, []);

  const setBlocks = (next: Block[]) => onChange({ ...content, blocks: next });

  function add(type: BlockType, index: number) {
    const block = newBlock(type);
    setBlocks(blocks.toSpliced(index, 0, block));
    setSelectedId(block.id);
  }

  function move(index: number, by: number) {
    setBlocks(blocks.toSpliced(index, 1).toSpliced(index + by, 0, blocks[index]));
  }

  function startFrom(example: MessageContent) {
    setSelectedId(null);
    onChange(example);
    toast('Message replaced', { action: { label: 'Undo', onClick: () => onChange(content) } });
  }

  const focusText = () => textActions.current?.focus();

  return (
    <section aria-label='Message' className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <p className='text-sm text-muted-foreground'>{caption}</p>
        <div className='flex gap-2'>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline'>
                <LayoutTemplate />
                Examples
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-64'>
              {examplesFor(kind, defaults).map((example) => (
                <DropdownMenuItem key={example.name} className='flex-col items-start gap-0' onSelect={() => startFrom(example.content)}>
                  {example.name}
                  <span className='text-xs text-muted-foreground'>{example.description}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <ColorPicker color={content.color} defaultColor={defaults.color[kind]} onChange={(color) => onChange({ ...content, color })} />
        </div>
      </div>

      <div className='flex gap-4 rounded-xl border bg-discord p-4 text-base leading-snug text-discord-text'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
        <img src={data.bot.avatar} alt='' className='size-10 rounded-full max-sm:hidden' />
        <div className='min-w-0 flex-1'>
          <p className='flex items-center gap-1.5'>
            <span className='font-medium text-discord-heading'>{data.bot.name}</span>
            <span className='rounded-sm bg-discord-blurple px-1 text-xs font-medium text-white'>APP</span>
            <span className='text-xs text-discord-muted'>
              <LocalTime time={data.now} format={{ timeStyle: 'short' }} />
            </span>
          </p>
          <div
            className='mt-1 flex max-w-xl flex-col rounded-lg border border-l-4 border-discord-border bg-discord-box p-3'
            style={{ borderLeftColor: toHex(content.color ?? defaults.color[kind]) }}
          >
            {blocks.map((block, index) => (
              <div
                key={block.id}
                data-block
                className={cn(
                  'relative -mx-2 rounded-md px-2 py-1 ring-inset hover:ring-1 hover:ring-discord-muted',
                  block.id === selectedId && 'ring-2 ring-ring hover:ring-2 hover:ring-ring',
                )}
                onClickCapture={() => setSelectedId(block.id)}
                onKeyDown={(event) => {
                  // Not from a popover it opened, which closes by itself first
                  if (event.key === 'Escape' && event.currentTarget.contains(event.target as Node)) setSelectedId(null);
                }}
              >
                {block.id === selectedId && (
                  <div
                    role='toolbar'
                    aria-label='Change this part'
                    className='absolute right-0 bottom-full z-10 mb-1 flex items-center rounded-lg border bg-popover p-0.5 text-popover-foreground shadow-md'
                  >
                    <BlockActions block={block} textActions={textActions} onChange={(changed) => setBlocks(replaceById(blocks, changed))} />
                    <Separator orientation='vertical' className='mx-0.5 my-1' />
                    <IconButton icon={ArrowUp} label='Move up' disabled={index === 0} onClick={() => move(index, -1)} />
                    <IconButton icon={ArrowDown} label='Move down' disabled={index === blocks.length - 1} onClick={() => move(index, 1)} />
                    <IconButton
                      icon={Trash2}
                      label='Delete'
                      onClick={() => {
                        setBlocks(withoutId(blocks, block.id));
                        setSelectedId(null);
                      }}
                    />
                  </div>
                )}
                <BlockView
                  block={block}
                  data={data}
                  defaultText={defaults.text[kind]}
                  isSelected={block.id === selectedId}
                  textActions={textActions}
                  onChange={(changed) => setBlocks(replaceById(blocks, changed))}
                  onRemove={() => setBlocks(withoutId(blocks, block.id))}
                />
              </div>
            ))}
            {blocks.length === 0 && <p className='text-discord-muted'>Nothing here yet. Add a text to start.</p>}
          </div>
          <AddMenu onAdd={(type) => add(type, blocks.length)} onClosed={focusText}>
            <Button variant='ghost' size='sm' className='mt-2 text-discord-muted'>
              <Plus />
              Add
            </Button>
          </AddMenu>
        </div>
      </div>
      {children}
    </section>
  );
}

/** The buttons of the toolbar only one type of block has. */
function BlockActions({ block, textActions, onChange }: { block: Block; textActions: React.RefObject<TextActions | null>; onChange: (block: Block) => void }) {
  // The text keeps the cursor and what's selected in it while its buttons are used
  const keepFocus = (event: React.PointerEvent | React.MouseEvent) => event.preventDefault();

  switch (block.type) {
    case 'text':
      return (
        <>
          <IconButton icon={Bold} label='Bold' onMouseDown={keepFocus} onClick={() => textActions.current?.wrap('**')} />
          <IconButton icon={Italic} label='Italic' onMouseDown={keepFocus} onClick={() => textActions.current?.wrap('*')} />
          <IconButton icon={Braces} label='Insert a placeholder' onMouseDown={keepFocus} onClick={() => textActions.current?.insert('{')} />
          <IconButton
            icon={ImagePlus}
            label='Picture beside the text'
            disabled={block.accessory !== null}
            onMouseDown={keepFocus}
            onClick={() => onChange({ ...block, accessory: { type: 'picture', picture: newPicture('{user.avatar}') } })}
          />
        </>
      );
    case 'pictures':
      return (
        <IconButton
          icon={ImagePlus}
          label='Add a picture'
          disabled={block.pictures.length >= MAX_PICTURES}
          onClick={() => onChange({ ...block, pictures: [...block.pictures, newPicture('')] })}
        />
      );
    case 'divider':
      return (
        <>
          <IconButton
            icon={Minus}
            label={block.line ? 'Hide the line' : 'Show the line'}
            aria-pressed={block.line}
            className='aria-pressed:bg-muted'
            onClick={() => onChange({ ...block, line: !block.line })}
          />
          <IconButton
            icon={UnfoldVertical}
            label={block.spacing === 'large' ? 'Less space' : 'More space'}
            aria-pressed={block.spacing === 'large'}
            className='aria-pressed:bg-muted'
            onClick={() => onChange({ ...block, spacing: block.spacing === 'large' ? 'small' : 'large' })}
          />
        </>
      );
    case 'buttons':
      return (
        <IconButton
          icon={SquareMousePointer}
          label='Add a button'
          disabled={block.buttons.length >= MAX_BUTTONS}
          onClick={() => onChange({ ...block, buttons: [...block.buttons, newButton()] })}
        />
      );
  }
}

interface BlockViewProps {
  block: Block;
  data: MessageData;
  /** What a text says that wasn't changed. */
  defaultText: string;
  isSelected: boolean;
  textActions: React.RefObject<TextActions | null>;
  onChange: (block: Block) => void;
  /** Takes the whole block out, like when its last picture is removed. */
  onRemove: () => void;
}

function BlockView({ block, data, defaultText, isSelected, textActions, onChange, onRemove }: BlockViewProps) {
  switch (block.type) {
    case 'text': {
      const { accessory } = block;
      const text = block.text ?? defaultText;
      return (
        <div className='flex gap-3'>
          <div className='relative min-w-0 flex-1'>
            {isSelected ? (
              <TextField
                ref={textActions}
                text={text}
                data={data}
                onChange={(changed) => onChange({ ...block, text: changed === defaultText ? null : changed })}
              />
            ) : (
              <>
                <div className='wrap-break-word'>
                  {text.trim() ? (
                    <Markdown text={fillPlaceholders(namesToMentions(text, data.server), data)} data={data} />
                  ) : (
                    <span className='text-discord-muted'>Empty text</span>
                  )}
                </div>
                <button
                  type='button'
                  aria-label='Change the text'
                  className='absolute inset-0 cursor-text rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring'
                />
              </>
            )}
          </div>
          {accessory?.type === 'picture' && (
            <PictureButton
              picture={accessory.picture}
              data={data}
              onChange={(picture) => onChange({ ...block, accessory: { type: 'picture', picture } })}
              onRemove={() => onChange({ ...block, accessory: null })}
              className='size-20 shrink-0'
            />
          )}
          {accessory?.type === 'button' && (
            <MessageButtonEditor
              button={accessory.button}
              data={data}
              onChange={(button) => onChange({ ...block, accessory: { type: 'button', button } })}
              onRemove={() => onChange({ ...block, accessory: null })}
            />
          )}
        </div>
      );
    }
    case 'pictures':
      return (
        <div className={cn('grid gap-1', block.pictures.length > 1 && 'grid-cols-2')}>
          {block.pictures.map((picture) => (
            <PictureButton
              key={picture.id}
              picture={picture}
              data={data}
              onChange={(changed) => onChange({ ...block, pictures: replaceById(block.pictures, changed) })}
              onRemove={() => (block.pictures.length > 1 ? onChange({ ...block, pictures: withoutId(block.pictures, picture.id) }) : onRemove())}
              className={cn(block.pictures.length > 1 && 'aspect-video')}
            />
          ))}
        </div>
      );
    case 'divider':
      return (
        <button
          type='button'
          aria-label='Change the divider'
          className={cn(
            'flex w-full items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring',
            block.spacing === 'large' ? 'h-8' : 'h-4',
          )}
        >
          <span className={cn('h-px w-full', block.line && 'bg-discord-grey')} />
        </button>
      );
    case 'buttons':
      return (
        <div className='flex flex-wrap gap-2'>
          {block.buttons.map((button) => (
            <MessageButtonEditor
              key={button.id}
              button={button}
              data={data}
              onChange={(changed) => onChange({ ...block, buttons: replaceById(block.buttons, changed) })}
              onRemove={() => (block.buttons.length > 1 ? onChange({ ...block, buttons: withoutId(block.buttons, button.id) }) : onRemove())}
            />
          ))}
        </div>
      );
  }
}
