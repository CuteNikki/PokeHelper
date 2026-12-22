'use client';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from 'cn';
import { ChevronDown, EyeOff, GripVertical, Lock, LogOut, MoreHorizontal, PackageOpen, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { AddMenu, PART_ICONS, SLOT_ICONS } from '@/components/editor/add-menu';
import { BlockFields, type EditableBlock } from '@/components/editor/block-fields';
import { ColorDot, ColorPicker } from '@/components/editor/color-picker';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Toggle } from '@/components/ui/toggle';
import { useDragAccessibility } from '@/hooks/use-drag-accessibility';
import { isBox, isSlot, placePart, removePart, replaceBlock, replaceBox } from '@/lib/discord/parts';
import type { Block, Box, DefaultText, MessageContent, Part, PartType, SlotViews } from '@/lib/message';
import { MAX_PARTS, newBlock, newBox } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

/**
 * A row of the list: a block, a box, or the end of a box, which is where its button to add to it is. The blocks between a box and its end
 * are in it, so one list can be sorted into and out of boxes, also with the keyboard.
 */
type Row =
  { kind: 'block'; id: string; block: Block; box: Box | null } | { kind: 'box'; id: string; box: Box; number: number } | { kind: 'end'; id: string; box: Box };

const endId = (box: Box) => `end:${box.id}`;

/** What the message itself can have added, in the order of its buttons. */
const ADDABLE: PartType[] = ['text', 'pictures', 'buttons', 'divider', 'box'];

/** The rows of the content, or only those of the message itself while a box is moved, which can't go into another. */
function rowsOf(content: MessageContent, onlyParts: boolean): Row[] {
  let number = 0;
  return content.parts.flatMap((part): Row[] => {
    if (!isBox(part)) return [{ kind: 'block', id: part.id, block: part, box: null }];
    number += 1;
    const box: Row = { kind: 'box', id: part.id, box: part, number };
    if (onlyParts) return [box];
    return [box, ...part.blocks.map((block): Row => ({ kind: 'block', id: block.id, block, box: part })), { kind: 'end', id: endId(part), box: part }];
  });
}

/** The content the rows make in their order. */
function contentOf(rows: Row[]): MessageContent {
  const parts: Part[] = [];
  let box: Box | null = null;
  for (const row of rows) {
    if (row.kind === 'box') {
      box = { ...row.box, blocks: [] };
      parts.push(box);
    } else if (row.kind === 'end') box = null;
    else if (box) box.blocks.push(row.block);
    else parts.push(row.block);
  }
  return { parts };
}

/** The box a block would be in if it was dropped where it's over, which its row shows while it's moved. */
function boxWhenMoved(rows: Row[], activeId: string, overId: string): Box | null {
  const from = rows.findIndex((row) => row.id === activeId);
  const to = rows.findIndex((row) => row.id === overId);
  let box: Box | null = null;
  for (const row of arrayMove(rows, from, to)) {
    if (row.id === activeId) return box;
    if (row.kind === 'box') box = row.box;
    else if (row.kind === 'end') box = null;
  }
  return null;
}

interface PartListProps {
  content: MessageContent;
  data: MessageData;
  defaultText: DefaultText;
  defaultColor: number | null;
  slots: SlotViews;
  /** How long all texts of the message are together. */
  textLength: number;
  maxText: number;
  /** How many of Discord's components the message takes. */
  components: number;
  /** The blocks that are open, with their fields shown. */
  open: ReadonlySet<string>;
  /** The part that was just added, which takes the focus. */
  added: string | null;
  onToggle: (id: string) => void;
  onAdd: (id: string) => void;
  onChange: (content: MessageContent) => void;
}

/** The parts of the message, which are sorted by dragging them, also into and out of boxes, and changed by opening them. */
export function PartList({
  content,
  data,
  defaultText,
  defaultColor,
  slots,
  textLength,
  maxText,
  components,
  open,
  added,
  onToggle,
  onAdd,
  onChange,
}: PartListProps) {
  const t = useTranslations('editor');
  const [active, setActive] = useState<Row | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const id = useId();
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const rows = rowsOf(content, active?.kind === 'box');
  const boxes = content.parts.filter(isBox);

  function add(type: PartType, box: Box | null) {
    const part = type === 'box' ? newBox() : newBlock(type, data, t('buttons.new'));
    onChange(placePart(content, part, box?.id ?? null));
    onAdd(part.id);
  }

  const accessibility = useDragAccessibility(rows.map((row) => row.id));

  function end({ active: dragged, over }: DragEndEvent) {
    setActive(null);
    setOverId(null);
    if (!over || dragged.id === over.id) return;
    const from = rows.findIndex((row) => row.id === dragged.id);
    const to = rows.findIndex((row) => row.id === over.id);
    // A box moves with its blocks, among the parts of the message
    if (active?.kind === 'box') onChange({ parts: arrayMove(content.parts, from, to) });
    else onChange(contentOf(arrayMove(rows, from, to)));
  }

  const actions = (row: Row) => ({
    onToggle: () => onToggle(row.id),
    onChange: (block: Block) => onChange(replaceBlock(content, block.id, () => block)),
    onBoxChange: (box: Box) => onChange(replaceBox(content, box.id, () => box)),
    onRemove: () => {
      if (row.kind !== 'box') return onChange(removePart(content, row.id));
      // The bot's own parts in a box stay, where the box was
      onChange({ parts: content.parts.flatMap((part): Part[] => (part.id === row.id ? row.box.blocks.filter(isSlot) : [part])) });
    },
    onPlace: (block: Block, box: Box | null) => {
      // Out of its box, it goes right after it
      const after = row.kind === 'block' && row.box ? content.parts.findIndex((part) => part.id === row.box?.id) + 1 : undefined;
      onChange(placePart(content, block, box?.id ?? null, box ? undefined : after));
    },
    onUnbox: (box: Box) => onChange({ parts: content.parts.flatMap((part) => (part.id === box.id ? box.blocks : [part])) }),
    onAddTo: (type: PartType, box: Box) => add(type, box),
  });

  return (
    <div className='flex flex-col gap-3'>
      <DndContext
        // Its own IDs are counted, which goes on with every page the server renders but starts over in the browser
        id={id}
        accessibility={accessibility}
        sensors={sensors}
        collisionDetection={closestCenter}
        // Measured again as the rows close when a drag starts
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={({ active: dragged }: DragStartEvent) => setActive(rows.find((row) => row.id === dragged.id) ?? null)}
        onDragOver={({ over }: DragOverEvent) => setOverId(over ? String(over.id) : null)}
        onDragEnd={end}
        onDragCancel={() => {
          setActive(null);
          setOverId(null);
        }}
      >
        <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
          <ul aria-label={t('list.label')} className='flex flex-col'>
            {rows.map((row) => {
              // Where a block would go while it's moved, which its row shows already
              const box = row.kind === 'block' && active?.id === row.id && overId ? boxWhenMoved(rows, row.id, overId) : row.kind === 'block' ? row.box : null;
              return (
                <SortableRow
                  key={row.id}
                  row={row}
                  box={box}
                  boxes={boxes}
                  data={data}
                  defaultText={defaultText}
                  defaultColor={defaultColor}
                  slots={slots}
                  textLength={textLength}
                  maxText={maxText}
                  // Closed while something is dragged, so the rows are short and the same height, also for the steps of the keyboard
                  isOpen={open.has(row.id) && !active}
                  isAdded={added === row.id}
                  {...actions(row)}
                />
              );
            })}
          </ul>
        </SortableContext>
        <DragOverlay>{active && <RowHeader row={active} isOverlay defaultText={defaultText} defaultColor={defaultColor} slots={slots} />}</DragOverlay>
      </DndContext>
      {content.parts.length === 0 && <p className='text-sm text-muted-foreground'>{t('list.empty')}</p>}
      {/* A button for each, as in one click is how most is added */}
      <div className='flex flex-wrap items-center gap-2'>
        {ADDABLE.map((type) => {
          const Icon = PART_ICONS[type];
          return (
            <Button key={type} variant='outline' size='sm' onClick={() => add(type, null)}>
              <Icon />
              {t(`types.${type}`)}
            </Button>
          );
        })}
        <span className={cn('ml-auto text-xs text-muted-foreground tabular-nums', components > MAX_PARTS && 'text-destructive')}>
          {t('list.components', { count: components, max: MAX_PARTS })}
        </span>
      </div>
    </div>
  );
}

interface RowProps {
  row: Row;
  /** The box the row's block is in, also while it's moved. */
  box: Box | null;
  boxes: Box[];
  data: MessageData;
  defaultText: DefaultText;
  defaultColor: number | null;
  slots: SlotViews;
  textLength: number;
  maxText: number;
  isOpen: boolean;
  isAdded: boolean;
  onToggle: () => void;
  onChange: (block: Block) => void;
  onBoxChange: (box: Box) => void;
  onRemove: () => void;
  onPlace: (block: Block, box: Box | null) => void;
  onUnbox: (box: Box) => void;
  onAddTo: (type: PartType, box: Box) => void;
}

function SortableRow(props: RowProps) {
  const t = useTranslations('editor.list');
  const { row, box, defaultColor } = props;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
    // The end of a box stays where it is, as what's moved past it goes into or out of the box
    disabled: row.kind === 'end' ? { draggable: true } : undefined,
  });
  /** The box the row is in, whose color runs down its side. */
  const inBox = row.kind === 'block' ? box : row.kind === 'end' ? row.box : null;

  return (
    <li
      ref={setNodeRef}
      id={`part-${row.id}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('relative py-1', inBox && 'pl-6', isDragging && 'z-10 opacity-50')}
    >
      {inBox && (
        <span aria-hidden className='absolute inset-y-0 left-2 grid w-1'>
          <ColorDot color={inBox.color ?? defaultColor} className='size-auto border-0 bg-border' />
        </span>
      )}
      {row.kind === 'end' ? (
        <AddMenu onAdd={(type) => props.onAddTo(type, row.box)}>
          <Button variant='ghost' size='sm'>
            <Plus />
            {t('addToBox', { number: rowNumber(props.boxes, row.box) })}
          </Button>
        </AddMenu>
      ) : (
        <div className='rounded-lg border bg-card'>
          <RowHeader {...props} handle={{ ref: setActivatorNodeRef, ...attributes, ...listeners }} />
          {row.kind === 'block' && !isSlot(row.block) && props.isOpen && (
            <div id={`part-${row.id}-fields`} className='border-t p-3'>
              <BlockFields
                block={row.block}
                data={props.data}
                defaultText={props.defaultText(row.block.id)}
                textLength={props.textLength}
                maxText={props.maxText}
                autoFocus={props.isAdded}
                onChange={props.onChange}
              />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

const rowNumber = (boxes: Box[], box: Box) => boxes.findIndex((entry) => entry.id === box.id) + 1;

/** What's said about a block when it's closed. */
function summaryOf(block: EditableBlock, defaultText: DefaultText, t: ReturnType<typeof useTranslations<'editor.summary'>>) {
  switch (block.type) {
    case 'text':
      return (block.text ?? defaultText(block.id) ?? '').split('\n').find((line) => line.trim()) ?? t('empty');
    case 'pictures':
      return t('pictures', { count: block.pictures.length });
    case 'divider':
      return t('line', { line: String(block.line), spacing: block.spacing });
    case 'buttons':
      // A server's emoji by its name, as it's written in full
      return block.buttons.map((button) => button.label || button.emoji?.replace(/^<a?:(\w+):\d+>$/, ':$1:') || t('noLabel')).join(', ') || t('noButtons');
  }
}

type HeaderProps = Partial<RowProps> &
  Pick<RowProps, 'row' | 'defaultText' | 'defaultColor' | 'slots'> & {
    /** The copy that follows the pointer while it's dragged. */
    isOverlay?: boolean;
    handle?: React.ComponentProps<'button'> & { ref?: React.Ref<HTMLButtonElement> };
  };

/** The row's name, what's in it, and what can be done with it. */
function RowHeader({ row, boxes = [], defaultText, defaultColor, slots, isOpen, isAdded, isOverlay, handle, ...props }: HeaderProps) {
  const t = useTranslations('editor');
  const summaryTexts = useTranslations('editor.summary');
  if (row.kind === 'end') return null;
  const slot = row.kind === 'block' && isSlot(row.block) ? row.block.slot : null;

  /** The row's icon, name and what's in it. */
  function describe(shown: Exclude<Row, { kind: 'end' }>) {
    if (shown.kind === 'box') {
      const { blocks } = shown.box;
      const summary = blocks.length === 0 ? summaryTexts('empty') : summaryTexts('blocks', { count: blocks.length });
      return { Icon: PART_ICONS.box, title: t('list.boxTitle', { number: shown.number }), summary };
    }
    const { block } = shown;
    if (isSlot(block)) return { Icon: SLOT_ICONS[block.slot], title: t(`slots.${block.slot}`), summary: slots[block.slot]?.summary };
    return { Icon: PART_ICONS[block.type], title: t(`types.${block.type}`), summary: summaryOf(block, defaultText, summaryTexts) };
  }
  const { Icon, title, summary } = describe(row);

  return (
    <div className={cn('flex items-center gap-1 p-1.5', isOverlay && 'rounded-lg border bg-card shadow-lg')}>
      <Button variant='ghost' size='icon-sm' aria-label={t('list.move', { part: title })} className='cursor-grab touch-none' {...handle}>
        <GripVertical />
      </Button>
      {row.kind === 'block' && !slot ? (
        <button
          type='button'
          aria-expanded={isOpen}
          aria-controls={isOpen ? `part-${row.id}-fields` : undefined}
          // A part that was added is opened, and takes the focus unless its fields do, like a text
          autoFocus={isAdded && row.block.type !== 'text'}
          className='flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring'
          onClick={props.onToggle}
        >
          <Icon className='size-4 shrink-0 text-muted-foreground' />
          <span className='shrink-0 text-sm font-medium'>{title}</span>
          <span className='min-w-0 truncate text-sm text-muted-foreground'>{summary}</span>
          <ChevronDown className={cn('ml-auto size-4 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
        </button>
      ) : (
        <div className='flex min-w-0 flex-1 items-center gap-2 px-1 py-1'>
          <Icon className='size-4 shrink-0 text-muted-foreground' />
          <span className='shrink-0 text-sm font-medium'>{title}</span>
          <span className='min-w-0 truncate text-sm text-muted-foreground'>{summary}</span>
        </div>
      )}
      {row.kind === 'box' && !isOverlay && (
        <>
          <ColorPicker isCompact color={row.box.color} defaultColor={defaultColor} onChange={(color) => props.onBoxChange?.({ ...row.box, color })} />
          <Toggle
            variant='outline'
            size='sm'
            pressed={row.box.spoiler}
            aria-label={t('list.spoilerLabel')}
            onPressedChange={(spoiler) => props.onBoxChange?.({ ...row.box, spoiler })}
          >
            <EyeOff />
            <span className='max-sm:hidden'>{t('list.spoiler')}</span>
          </Toggle>
        </>
      )}
      {!isOverlay && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon-sm' aria-label={t('list.more', { part: title })}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='min-w-48'>
            {row.kind === 'block' && <PlaceItems box={row.box} boxes={boxes} defaultColor={defaultColor} onPlace={(box) => props.onPlace?.(row.block, box)} />}
            {row.kind === 'box' && (
              <DropdownMenuItem disabled={row.box.blocks.length === 0} onSelect={() => props.onUnbox?.(row.box)}>
                <PackageOpen />
                {t('list.unbox')}
              </DropdownMenuItem>
            )}
            {slot ? (
              <DropdownMenuItem disabled>
                <Lock />
                {t('list.required')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem variant='destructive' onSelect={props.onRemove}>
                <Trash2 />
                {row.kind === 'box' ? t('list.deleteBox') : t('list.delete')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

/** Moving a block into another box or out of its own, also without dragging it. */
function PlaceItems({ box, boxes, defaultColor, onPlace }: { box: Box | null; boxes: Box[]; defaultColor: number | null; onPlace: (box: Box | null) => void }) {
  const t = useTranslations('editor.list');
  const others = boxes.filter((entry) => entry.id !== box?.id);
  if (!box && others.length === 0) return null;
  return (
    <>
      {others.length > 0 && <DropdownMenuLabel>{t('moveInto')}</DropdownMenuLabel>}
      {others.map((entry) => (
        <DropdownMenuItem key={entry.id} onSelect={() => onPlace(entry)}>
          <ColorDot color={entry.color ?? defaultColor} className='size-3' />
          {t('boxTitle', { number: rowNumber(boxes, entry) })}
        </DropdownMenuItem>
      ))}
      {box && (
        <DropdownMenuItem onSelect={() => onPlace(null)}>
          <LogOut />
          {t('takeOut')}
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
    </>
  );
}
