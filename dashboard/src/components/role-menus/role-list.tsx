'use client';

import { closestCenter, DndContext, type DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { RoleMenuSettings, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { GripVertical, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { EmojiPicker, emojiPicture, written } from '@/components/editor/emoji-picker';
import { IconButton } from '@/components/editor/icon-button';
import { Count } from '@/components/settings/target-list';
import { TargetName, TargetPicker } from '@/components/settings/targets';
import { Button } from '@/components/ui/button';
import { nextEmoji } from '@/lib/role-menus';

type MenuRole = RoleMenuSettings['roles'][number];

interface RoleListProps {
  server: ServerAnswer;
  roles: MenuRole[];
  max: number;
  onChange: (roles: MenuRole[]) => void;
}

/** The roles of a menu with their emoji, sorted by dragging them. */
export function RoleList({ server, roles, max, onChange }: RoleListProps) {
  const id = useId();
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = roles.map(({ roleId }) => roleId);
  const remove = (roleId: string) => onChange(roles.filter((role) => role.roleId !== roleId));

  function end({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id) onChange(arrayMove(roles, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  }

  return (
    <div className='grid grid-cols-1 gap-2'>
      {roles.length > 0 && (
        <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ul className='grid grid-cols-1 divide-y rounded-xl border'>
              {roles.map((role) => (
                <RoleRow
                  key={role.roleId}
                  server={server}
                  role={role}
                  onEmoji={(emoji) => onChange(roles.map((other) => (other.roleId === role.roleId ? { ...other, emoji } : other)))}
                  onRemove={() => remove(role.roleId)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <div className='flex items-center gap-2'>
        <TargetPicker
          kind='role'
          server={server}
          picked={ids}
          max={max}
          givable
          onToggle={(roleId) => (ids.includes(roleId) ? remove(roleId) : onChange([...roles, { roleId, emoji: nextEmoji(roles) }]))}
        />
        <Count count={roles.length} max={max} />
      </div>
    </div>
  );
}

interface RoleRowProps {
  server: ServerAnswer;
  role: MenuRole;
  onEmoji: (emoji: string) => void;
  onRemove: () => void;
}

function RoleRow({ server, role: { roleId, emoji }, onEmoji, onRemove }: RoleRowProps) {
  const t = useTranslations();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: roleId });
  const name = server.roles.find((role) => role.id === roleId)?.name ?? t('pickers.deletedRole');
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('flex items-center gap-1 p-1.5 text-sm', isDragging && 'relative z-10 rounded-xl bg-muted shadow-lg')}
    >
      <Button
        ref={setActivatorNodeRef}
        variant='ghost'
        size='icon-sm'
        aria-label={t('roleMenusPage.role.move', { role: name })}
        className='cursor-grab touch-none'
        {...attributes}
        {...listeners}
      >
        <GripVertical />
      </Button>
      <EmojiPicker emojis={server.emojis} onPick={(picked) => onEmoji(typeof picked === 'string' ? picked : written(picked))}>
        <Button variant='outline' size='icon-sm' aria-label={t('roleMenusPage.role.emoji', { role: name })} title={t('editor.emoji.change')}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Emoji pictures are tiny and come in the size they're shown in */}
          <img src={emojiPicture(emoji)} alt='' className='size-5 object-contain' />
        </Button>
      </EmojiPicker>
      <span className='min-w-0 flex-1 pl-2'>
        <TargetName kind='role' id={roleId} server={server} />
      </span>
      <IconButton icon={X} label={t('pickers.remove')} onClick={onRemove} />
    </li>
  );
}
