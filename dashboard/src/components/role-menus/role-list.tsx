'use client';

import type { RoleMenuSettings, ServerAnswer } from 'bot/api';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmojiPicker, emojiPicture, written } from '@/components/editor/emoji-picker';
import { IconButton } from '@/components/editor/icon-button';
import { Sortable, SortableRow } from '@/components/settings/sortable';
import { Count } from '@/components/settings/target-list';
import { TargetName, TargetPicker } from '@/components/settings/targets';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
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
  const ids = roles.map(({ roleId }) => roleId);
  const remove = (roleId: string) => onChange(roles.filter((role) => role.roleId !== roleId));

  return (
    <div className='grid grid-cols-1 gap-2'>
      {roles.length > 0 && (
        <Sortable ids={ids} items={roles} onSort={onChange}>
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
        </Sortable>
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
  const name = server.roles.find((role) => role.id === roleId)?.name ?? t('pickers.deletedRole');
  return (
    <SortableRow id={roleId} moveLabel={t('roleMenusPage.role.move', { role: name })} className='gap-1 p-1.5 text-sm'>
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
    </SortableRow>
  );
}

const SKELETON_ROWS = 3;

/** The list while it loads, with as many roles as a menu usually has at least. */
export function RoleListSkeleton() {
  return (
    <div className='grid grid-cols-1 gap-2'>
      <div className='grid grid-cols-1 divide-y rounded-xl border'>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className='flex items-center gap-4 p-1.5 pl-10'>
            <Skeleton className='size-7 rounded-lg' />
            <Skeleton className='h-4 w-32' />
          </div>
        ))}
      </div>
      <Skeleton className='h-7 w-28 rounded-lg' />
    </div>
  );
}
