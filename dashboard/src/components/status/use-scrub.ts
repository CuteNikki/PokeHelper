'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';

/**
 * Picking one of a row of things, like the days of a chart, by pointing at it, tapping or dragging over it, or with the arrow keys, for a
 * line that tells about it. Without a pick, it tells about the last one. Works like a slider for screen readers, which read that line.
 */
export function useScrub({
  count,
  firstShown,
  indexAt,
  label,
}: {
  count: number;
  /** The first one on the screen right now, when narrow screens leave some out at the start. */
  firstShown: () => number;
  /** The one under the pointer. */
  indexAt: (event: PointerEvent<HTMLElement>) => number;
  /** What the line says about one, for screen readers. */
  label: (index: number) => string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const last = count - 1;
  // The row can get shorter while one is picked, like for a shorter time
  const shown = Math.min(picked ?? last, last);
  const pick = (index: number) => setPicked(Math.min(last, Math.max(firstShown(), index)));

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    if (step !== undefined) pick(shown + step);
    else if (event.key === 'Home') pick(firstShown());
    else if (event.key === 'End') pick(last);
    else return;
    event.preventDefault();
  };

  return {
    shown,
    picking: picked !== null,
    props: {
      role: 'slider',
      tabIndex: 0,
      'aria-valuemin': 0,
      'aria-valuemax': last,
      'aria-valuenow': shown,
      'aria-valuetext': label(shown),
      onKeyDown,
      onPointerDown: (event: PointerEvent<HTMLElement>) => pick(indexAt(event)),
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        // A finger only picks while it's down, a mouse whenever it's over
        if (event.pointerType === 'mouse' || event.buttons > 0) pick(indexAt(event));
      },
      // A tap stays picked, as a finger lifts right after
      onPointerLeave: (event: PointerEvent<HTMLElement>) => event.pointerType === 'mouse' && setPicked(null),
      onBlur: () => setPicked(null),
    },
  };
}
