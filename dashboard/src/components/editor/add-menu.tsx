'use client';

import { GalleryHorizontalEnd, type LucideIcon, MousePointerClick, SeparatorHorizontal, Type } from 'lucide-react';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { BlockType } from '@/lib/message';

const TYPES: { type: BlockType; label: string; icon: LucideIcon }[] = [
  { type: 'text', label: 'Text', icon: Type },
  { type: 'pictures', label: 'Picture', icon: GalleryHorizontalEnd },
  { type: 'buttons', label: 'Buttons', icon: MousePointerClick },
  { type: 'divider', label: 'Divider', icon: SeparatorHorizontal },
];

interface AddMenuProps {
  children: React.ReactNode;
  onAdd: (type: BlockType) => void;
  /** Runs once the menu is closed, as it holds on to the focus until then. */
  onClosed: () => void;
}

/** Asks what to add to the message. */
export function AddMenu({ children, onAdd, onClosed }: AddMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        align='start'
        className='min-w-40'
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
      >
        {TYPES.map(({ type, label, icon: Icon }) => (
          <DropdownMenuItem key={type} onSelect={() => onAdd(type)}>
            <Icon />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
