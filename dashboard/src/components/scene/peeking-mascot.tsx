import { cn } from 'cn';

import { LivelyMascot, type Reaction } from '@/components/scene/lively-mascot';

/** The mascot looking over an edge: only its upper part, which comes up from behind it. Its bottom goes where the edge is. */
export function PeekingMascot({ reaction, className }: { reaction?: Reaction; className?: string }) {
  return (
    // Only the top of it shows: the box keeps its shape (min-h-0, or it grows to the whole mascot) and cuts off what's below
    <div className={cn('aspect-9/8 min-h-0 w-32 clip-below', className)}>
      <LivelyMascot reaction={reaction} className='w-full animate-peek cursor-pointer motion-reduce:animate-none' />
    </div>
  );
}
