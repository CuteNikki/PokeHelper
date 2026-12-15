'use client';

import { cn } from 'cn';
import { ArrowDown, ArrowUp, Bold, Braces, ImagePlus, Italic, LayoutTemplate, Minus, Plus, SquareMousePointer, Trash2, UnfoldVertical } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { WelcomeAnswer } from 'bot/api';
import { toast } from 'sonner';

import { AddMenu } from '@/components/editor/add-menu';
import { ColorPicker, toHex } from '@/components/editor/color-picker';
import { IconButton } from '@/components/editor/icon-button';
import { AppTag } from '@/components/editor/discord-icons';
import { MessageButtonEditor } from '@/components/editor/message-button';
import { PictureButton, type PictureLayout } from '@/components/editor/picture-button';
import { type TextActions, TextField } from '@/components/editor/text-field';
import { LocalTime, useTimeZone } from '@/components/local-time';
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
  type Picture,
} from '@/lib/message';
import { markdown, type Names } from '@/lib/discord/markdown';
import { namesOf } from '@/lib/discord/names';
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
  const names = namesOf(data, useLocale(), useTimeZone());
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

      <div className='discord-view overflow-hidden rounded-xl border'>
        <div className='chat'>
          <div className='message'>
            {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
            <img className='avatar' src={data.bot.avatar} alt='' />
            <div className='header'>
              {/* The bot's name on the server can be long, which in a narrow window would run under the time */}
              <span className='username min-w-0 truncate'>{data.bot.name}</span>
              <AppTag />
              <span className='time shrink-0'>
                <LocalTime time={data.now} format={{ timeStyle: 'short' }} />
              </span>
            </div>
            <div className='accessories'>
              {/* As wide as it gets, unlike on Discord, so it doesn't change its width while a text is being written */}
              <div className='components' style={{ width: '100%' }}>
                <div className='accent unclipped container' style={{ '--accent': toHex(content.color ?? defaults.color[kind]) } as React.CSSProperties}>
                  {blocks.map((block, index) => (
                    <div
                      key={block.id}
                      data-block
                      className={cn(
                        'relative rounded-sm outline-offset-4 hover:outline-1 hover:outline-(--text-muted)',
                        block.id === selectedId && 'outline-2 outline-ring hover:outline-2 hover:outline-ring',
                      )}
                      onClickCapture={() => setSelectedId(block.id)}
                      onKeyDown={(event) => {
                        // Not from a popover it opened, which closes by itself first
                        if (event.key === 'Escape' && event.currentTarget.contains(event.target as Node)) setSelectedId(null);
                      }}
                    >
                      {block.id === selectedId && (
                        <div
                          data-site-ui
                          role='toolbar'
                          aria-label='Change this part'
                          className='absolute right-0 bottom-full z-10 mb-2 flex items-center rounded-lg border bg-popover p-0.5 text-popover-foreground shadow-md'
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
                        names={names}
                        defaultText={defaults.text[kind]}
                        isSelected={block.id === selectedId}
                        textActions={textActions}
                        onChange={(changed) => setBlocks(replaceById(blocks, changed))}
                        onRemove={() => setBlocks(withoutId(blocks, block.id))}
                      />
                    </div>
                  ))}
                  {blocks.length === 0 && <p className='markup text-(--text-muted)'>Nothing here yet. Add a text to start.</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <AddMenu onAdd={(type) => add(type, blocks.length)} onClosed={focusText}>
        <Button variant='outline' className='self-start'>
          <Plus />
          Add
        </Button>
      </AddMenu>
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
  names: Names;
  /** What a text says that wasn't changed. */
  defaultText: string;
  isSelected: boolean;
  textActions: React.RefObject<TextActions | null>;
  onChange: (block: Block) => void;
  /** Takes the whole block out, like when its last picture is removed. */
  onRemove: () => void;
}

/** A text as Discord shows it. Made by the bot's own markdown code, which escapes what it's given and only links http(s). */
function TextView({ text, data, names }: { text: string; data: MessageData; names: Names }) {
  if (!text.trim()) return <p className='markup text-(--text-muted)'>Empty text</p>;
  const html = markdown(fillPlaceholders(namesToMentions(text, data.server), data), names);
  return <div className='markup text-display' dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Pictures laid out like Discord's gallery, the same as gallery() in the preview's components.ts. */
function Gallery({ pictures, render }: { pictures: Picture[]; render: (picture: Picture, layout: PictureLayout) => React.ReactNode }) {
  const items = (list: Picture[]) =>
    list.map((picture) => (
      <div key={picture.id} className='gallery-item'>
        <div className='gallery-frame'>{render(picture, 'frame')}</div>
      </div>
    ));
  if (pictures.length === 1) {
    return (
      <div className='gallery-line'>
        <div className='gallery single'>{render(pictures[0], 'single')}</div>
      </div>
    );
  }
  if (pictures.length === 3) {
    return (
      <div className='gallery'>
        <div className='gallery-three'>
          {items(pictures.slice(0, 1))}
          <div className='gallery-stack'>{items(pictures.slice(1))}</div>
        </div>
      </div>
    );
  }
  if (pictures.length === 4) {
    return (
      <div className='gallery'>
        <div className='gallery-four'>{items(pictures)}</div>
      </div>
    );
  }
  // More fill rows of three, under one wide picture or a pair for what doesn't fit
  const top = pictures.length % 3;
  const rest = pictures.slice(top);
  return (
    <div className='gallery'>
      {top > 0 && <div className={top === 1 ? 'gallery-wide' : 'gallery-pair'}>{items(pictures.slice(0, top))}</div>}
      {rest.length > 0 && <div className='gallery-grid'>{items(rest)}</div>}
    </div>
  );
}

function BlockView({ block, data, names, defaultText, isSelected, textActions, onChange, onRemove }: BlockViewProps) {
  switch (block.type) {
    case 'text': {
      const { accessory } = block;
      const text = block.text ?? defaultText;
      const written = isSelected ? (
        <div className='markup' data-site-ui>
          <TextField ref={textActions} text={text} data={data} onChange={(changed) => onChange({ ...block, text: changed === defaultText ? null : changed })} />
        </div>
      ) : (
        <>
          <TextView text={text} data={data} names={names} />
          {/* Over the text, so its links aren't followed while it's changed */}
          <button
            data-site-ui
            type='button'
            aria-label='Change the text'
            className='absolute inset-0 cursor-text rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'
          />
        </>
      );
      if (!accessory) return <div className='relative'>{written}</div>;
      return (
        <div className='section'>
          <div className='section-text relative'>{written}</div>
          <div className='accessory'>
            {accessory.type === 'picture' ? (
              <PictureButton
                picture={accessory.picture}
                data={data}
                layout='thumbnail'
                onChange={(picture) => onChange({ ...block, accessory: { type: 'picture', picture } })}
                onRemove={() => onChange({ ...block, accessory: null })}
              />
            ) : (
              <MessageButtonEditor
                button={accessory.button}
                data={data}
                names={names}
                onChange={(button) => onChange({ ...block, accessory: { type: 'button', button } })}
                onRemove={() => onChange({ ...block, accessory: null })}
              />
            )}
          </div>
        </div>
      );
    }
    case 'pictures':
      return (
        <Gallery
          pictures={block.pictures}
          render={(picture, layout) => (
            <PictureButton
              picture={picture}
              data={data}
              layout={layout}
              onChange={(changed) => onChange({ ...block, pictures: replaceById(block.pictures, changed) })}
              onRemove={() => (block.pictures.length > 1 ? onChange({ ...block, pictures: withoutId(block.pictures, picture.id) }) : onRemove())}
            />
          )}
        />
      );
    case 'divider':
      return (
        // Reaches into the gaps around it, so even a small one without a line can be clicked, without taking up room
        <button data-site-ui type='button' aria-label='Change the divider' className='-my-2 block w-full cursor-pointer py-2 outline-none'>
          <div className={cn('separator', block.spacing, block.line && 'divider')} />
        </button>
      );
    case 'buttons':
      return (
        <div className='action-row'>
          {block.buttons.map((button) => (
            <MessageButtonEditor
              key={button.id}
              button={button}
              data={data}
              names={names}
              onChange={(changed) => onChange({ ...block, buttons: replaceById(block.buttons, changed) })}
              onRemove={() => (block.buttons.length > 1 ? onChange({ ...block, buttons: withoutId(block.buttons, button.id) }) : onRemove())}
            />
          ))}
        </div>
      );
  }
}
