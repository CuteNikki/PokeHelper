import { cn } from 'cn';

import { toHex } from '@/components/editor/color-picker';
import { twemojiUrl } from '@/lib/discord/markdown';
import type { MessageData } from '@/lib/placeholders';

type Role = MessageData['server']['roles'][number];

/** A role like Discord lists it: a dot in its color, its name and its icon. */
export function RoleName({ role }: { role: Role }) {
  const icon = role.icon ?? (role.emoji ? twemojiUrl(role.emoji) : null);
  return (
    <span className='flex min-w-0 items-center gap-2'>
      {/* With an edge, as a role can be as dark as the page. One without a color gets the muted one, like Discord's gray */}
      <span
        className={cn('size-2.5 shrink-0 rounded-full ring-1 ring-foreground/40 ring-inset', !role.color && 'bg-muted-foreground')}
        style={role.color ? { backgroundColor: toHex(role.color) } : undefined}
      />
      <span className='truncate'>{role.name}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- Discord and the Twemoji route already have it in this size */}
      {icon && <img src={icon} alt='' className='size-4 shrink-0 object-contain' />}
    </span>
  );
}
