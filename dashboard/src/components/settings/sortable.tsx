'use client';

import { closestCenter, DndContext, type DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from 'cn';
import { GripVertical } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { useDragAccessibility } from '@/hooks/use-drag-accessibility';

interface SortableProps<T> {
  /** What tells the items apart, in their order. */
  ids: string[];
  items: T[];
  onSort: (items: T[]) => void;
  children: React.ReactNode;
}

/** A list that's sorted by dragging its rows, each a SortableRow. */
export function Sortable<T>({ ids, items, onSort, children }: SortableProps<T>) {
  const id = useId();
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function end({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id) onSort(arrayMove(items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  }

  return (
    <DndContext id={id} accessibility={useDragAccessibility(ids)} sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

interface SortableRowProps {
  id: string;
  /** What the handle does, for screen readers. */
  moveLabel: string;
  className?: string;
  children: React.ReactNode;
}

export function SortableRow({ id, moveLabel, className, children }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('flex items-center', className, isDragging && 'relative z-10 rounded-xl bg-muted shadow-lg')}
    >
      <Button
        ref={setActivatorNodeRef}
        type='button'
        variant='ghost'
        size='icon-sm'
        aria-label={moveLabel}
        className='cursor-grab touch-none'
        {...attributes}
        {...listeners}
      >
        <GripVertical />
      </Button>
      {children}
    </li>
  );
}
