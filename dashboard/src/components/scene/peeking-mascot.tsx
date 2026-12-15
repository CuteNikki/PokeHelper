import { cn } from 'cn';

import { LivelyMascot } from '@/components/scene/lively-mascot';

/** The mascot looking over an edge: only its upper part, which comes up from behind it. Its bottom goes where the edge is. */
export function PeekingMascot({ className }: { className?: string }) {
  return (
    <div className={cn('aspect-9/8 w-32 overflow-hidden', className)}>
      <LivelyMascot className='w-full animate-peek cursor-pointer motion-reduce:animate-none' />
    </div>
  );
}
