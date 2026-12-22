'use client';

import { useEffect, useRef, useState } from 'react';

import { Mascot } from '@/components/scene/mascot';

/** How long its look takes to catch up with the pointer, in milliseconds. */
const LAG = 90;
/** Closer than this it has caught up, where the whole way to a side is 1. */
const CLOSE = 0.001;

/** The mascot, which looks at the pointer once it has come in, and hops when it's clicked. */
export function LivelyMascot({ className }: { className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hops, setHops] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // It only starts looking around once it has come in: right away when it doesn't move in
    let ready = getComputedStyle(element).animationName === 'none';
    let pointed = false;
    const pointer = { x: 0, y: 0 };
    const look = { x: 0, y: 0 };
    let frame = 0;
    let before = 0;

    // Moves a bit closer with every frame. A transition would start over with every move of the pointer, which stutters.
    const follow = (now: number) => {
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

    const start = () => {
      if (frame || !ready || !pointed) return;
      before = performance.now();
      frame = requestAnimationFrame(follow);
    };
    const onMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointed = true;
      start();
    };
    // Its own coming in, not a hop inside it
    const onArrived = (event: AnimationEvent) => {
      if (event.target !== element) return;
      ready = true;
      start();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    element.addEventListener('animationend', onArrived);
    return () => {
      window.removeEventListener('pointermove', onMove);
      element.removeEventListener('animationend', onArrived);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <button ref={ref} type='button' tabIndex={-1} aria-hidden onClick={() => setHops(hops + 1)} className={className}>
      <span key={hops} className={hops > 0 ? 'block origin-bottom animate-hop motion-reduce:animate-none' : 'block'}>
        <Mascot className='w-full' />
      </span>
    </button>
  );
}
