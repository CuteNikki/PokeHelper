'use client';

import { useEffect, useRef, useState } from 'react';

import { Mascot } from '@/components/scene/mascot';

/** How long its look takes to catch up with the pointer, in milliseconds. */
const LAG = 90;
/** Closer than this it has caught up, where the whole way to a side is 1. */
const CLOSE = 0.001;

/** The mascot, which looks at the pointer and hops when it's clicked. */
export function LivelyMascot({ className }: { className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hops, setHops] = useState(0);

  useEffect(() => {
    const pointer = { x: 0, y: 0 };
    const look = { x: 0, y: 0 };
    let frame = 0;
    let before = 0;

    // Moves a bit closer with every frame. A transition would start over with every move of the pointer, which stutters.
    const follow = (now: number) => {
      const element = ref.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const x = pointer.x - (box.left + box.width / 2);
      const y = pointer.y - (box.top + box.height / 2);
      // Right on top of it, it looks straight ahead
      const reach = Math.max(Math.hypot(x, y), box.width) || 1;
      const way = { x: x / reach - look.x, y: y / reach - look.y };
      const step = 1 - Math.exp((before - now) / LAG);
      before = now;
      look.x += way.x * step;
      look.y += way.y * step;
      element.style.setProperty('--look-x', look.x.toFixed(4));
      element.style.setProperty('--look-y', look.y.toFixed(4));
      frame = Math.hypot(way.x, way.y) > CLOSE ? requestAnimationFrame(follow) : 0;
    };

    const onMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(follow);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <button ref={ref} type='button' tabIndex={-1} aria-hidden onClick={() => setHops(hops + 1)} className={className}>
      <span key={hops} className={hops > 0 ? 'block animate-hop motion-reduce:animate-none' : 'block'}>
        <Mascot className='w-full' />
      </span>
    </button>
  );
}
