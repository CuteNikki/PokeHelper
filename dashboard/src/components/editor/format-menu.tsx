'use client';

import {
  ALargeSmall,
  Code,
  EyeOff,
  Heading,
  Heading1,
  Heading2,
  Heading3,
  Link,
  List,
  ListOrdered,
  type LucideIcon,
  SquareCode,
  Strikethrough,
  TextQuote,
  Underline,
} from 'lucide-react';
import { type Messages, useTranslations } from 'next-intl';
import { useRef } from 'react';

import { IconButton } from '@/components/editor/icon-button';
import type { TextChange } from '@/components/editor/text-field';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { type LineFormat, link, toggleLines, wrap } from '@/lib/markdown-edit';

type FormatName = keyof Messages['editor']['format']['names'];

interface Format {
  name: FormatName;
  icon: LucideIcon;
  change: TextChange;
  /** How it's written, shown next to it, so it can be typed too. */
  markdown: string;
}

const marks = (name: FormatName, icon: LucideIcon, markdown: string, open: string, close = open): Format => ({
  name,
  icon,
  change: (...at) => wrap(...at, open, close),
  markdown,
});
const line = (name: FormatName & LineFormat, icon: LucideIcon, markdown: string): Format => ({
  name,
  icon,
  change: (...at) => toggleLines(...at, name),
  markdown,
});

/** The rest of Discord's markdown, by what's in a line and what a line is. Bold and italic have buttons of their own. */
const GROUPS: Format[][] = [
  [
    marks('underline', Underline, '__ __', '__'),
    marks('strikethrough', Strikethrough, '~~ ~~', '~~'),
    marks('spoiler', EyeOff, '|| ||', '||'),
    marks('code', Code, '` `', '`'),
    marks('codeBlock', SquareCode, '``` ```', '```\n', '\n```'),
    { name: 'link', icon: Link, change: link, markdown: '[ ]( )' },
  ],
  [line('heading1', Heading1, '#'), line('heading2', Heading2, '##'), line('heading3', Heading3, '###'), line('subtext', ALargeSmall, '-#')],
  [line('bullet', List, '-'), line('numbered', ListOrdered, '1.'), line('quote', TextQuote, '>')],
];

/** A menu with the rest of Discord's markdown, for the text's toolbar. Picking one again takes it away. */
export function FormatMenu({ onFormat }: { onFormat: (change: TextChange) => void }) {
  const t = useTranslations('editor.format');
  const isPicked = useRef(false);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {/* The text keeps the cursor and what's selected while the menu opens */}
        <IconButton icon={Heading} label={t('menu')} onMouseDown={(event) => event.preventDefault()} />
      </DropdownMenuTrigger>
      {/* After a pick the focus goes back into the text, which the change selects in. Closed without one, it goes back to the button */}
      <DropdownMenuContent
        className='w-56'
        onCloseAutoFocus={(event) => {
          if (isPicked.current) event.preventDefault();
          isPicked.current = false;
        }}
      >
        {GROUPS.map((group, index) => [
          index > 0 && <DropdownMenuSeparator key={`separator-${index}`} />,
          ...group.map(({ name, icon: Icon, change, markdown }) => (
            <DropdownMenuItem
              key={name}
              onSelect={() => {
                isPicked.current = true;
                onFormat(change);
              }}
            >
              <Icon />
              {t(`names.${name}`)}
              <span className='ml-auto font-mono text-xs text-muted-foreground'>{markdown}</span>
            </DropdownMenuItem>
          )),
        ])}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
