'use client';

import {
  AtSign,
  Folder,
  GalleryHorizontalEnd,
  List,
  Lock,
  type LucideIcon,
  MessageSquareQuote,
  MousePointerClick,
  SeparatorHorizontal,
  Ticket,
  Type,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { SlotName } from 'bot/api';
import type { BlockType, PartType } from '@/lib/message';

/** Each kind of part's icon. Their names are in editor.types. */
export const PART_ICONS: Record<PartType, LucideIcon> = {
  text: Type,
  pictures: GalleryHorizontalEnd,
  buttons: MousePointerClick,
  divider: SeparatorHorizontal,
  box: Folder,
};
/** Each slot's icon. Their names are in editor.slots. */
export const SLOT_ICONS: Record<SlotName, LucideIcon> = {
  ticketTypes: Ticket,
  ticketAnswers: MessageSquareQuote,
  ticketButtons: Lock,
  roleList: List,
  roleButtons: AtSign,
};
const BLOCK_TYPES: BlockType[] = ['text', 'pictures', 'buttons', 'divider'];

interface AddMenuProps {
  children: React.ReactNode;
  onAdd: (type: BlockType) => void;
}

/** Asks which block to add to a box, which can't have another box. */
export function AddMenu({ children, onAdd }: AddMenuProps) {
  /** Whether something was added, which then takes the focus itself. */
  const hasAdded = useRef(false);
  const t = useTranslations('editor.types');
  const item = (type: BlockType) => {
    const Icon = PART_ICONS[type];
    return (
      <DropdownMenuItem
        key={type}
        onSelect={() => {
          hasAdded.current = true;
          onAdd(type);
        }}
      >
        <Icon />
        {t(type)}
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
