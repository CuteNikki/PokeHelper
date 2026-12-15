'use client';

import { useEffect, useRef, useState } from 'react';

import { Mascot } from '@/components/scene/mascot';

/** How far its eyes go to each side, in the picture's units. */
const REACH = 9;

/** The mascot, which looks at the pointer and hops when it's clicked. */
export function LivelyMascot({ className }: { className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hops, setHops] = useState(0);

  useEffect(() => {
    const look = (event: PointerEvent) => {
      const element = ref.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const x = event.clientX - (box.left + box.width / 2);
      const y = event.clientY - (box.top + box.height / 2);
      const distance = Math.hypot(x, y) || 1;
      // Right on top of it, it looks straight ahead
      const reach = REACH * Math.min(1, distance / box.width);
      element.style.setProperty('--look-x', `${(x / distance) * reach}px`);
      element.style.setProperty('--look-y', `${(y / distance) * reach}px`);
    };
    window.addEventListener('pointermove', look, { passive: true });
    return () => window.removeEventListener('pointermove', look);
  }, []);

  return (
    <button ref={ref} type='button' tabIndex={-1} aria-hidden onClick={() => setHops(hops + 1)} className={className}>
      <span key={hops} className={hops > 0 ? 'block animate-hop motion-reduce:animate-none' : 'block'}>
        <Mascot className='w-full' />
      </span>
    </button>
  );
}
