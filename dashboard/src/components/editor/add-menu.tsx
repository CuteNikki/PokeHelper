'use client';

import { Folder, GalleryHorizontalEnd, type LucideIcon, MousePointerClick, SeparatorHorizontal, Type } from 'lucide-react';
import { useRef } from 'react';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { BlockType, PartType } from '@/lib/message';

/** Each kind of part, by its name and icon. */
export const PART_TYPES: Record<PartType, { label: string; icon: LucideIcon }> = {
  text: { label: 'Text', icon: Type },
  pictures: { label: 'Pictures', icon: GalleryHorizontalEnd },
  buttons: { label: 'Buttons', icon: MousePointerClick },
  divider: { label: 'Divider', icon: SeparatorHorizontal },
  box: { label: 'Box', icon: Folder },
};
const BLOCK_TYPES: BlockType[] = ['text', 'pictures', 'buttons', 'divider'];

interface AddMenuProps {
  children: React.ReactNode;
  /** Whether a box can be added too, which only the message itself can have, not a box. */
  withBox: boolean;
  onAdd: (type: PartType) => void;
}

/** Asks what to add. */
export function AddMenu({ children, withBox, onAdd }: AddMenuProps) {
  /** Whether something was added, which then takes the focus itself. */
  const hasAdded = useRef(false);
  const item = (type: PartType) => {
    const { label, icon: Icon } = PART_TYPES[type];
    return (
      <DropdownMenuItem
        key={type}
        onSelect={() => {
          hasAdded.current = true;
          onAdd(type);
        }}
      >
        <Icon />
        {label}
      </DropdownMenuItem>
    );
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        align='start'
        className='min-w-40'
        onCloseAutoFocus={(event) => {
          if (hasAdded.current) event.preventDefault();
          hasAdded.current = false;
        }}
      >
        {BLOCK_TYPES.map(item)}
        {withBox && (
          <>
            <DropdownMenuSeparator />
            {item('box')}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
