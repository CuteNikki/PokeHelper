'use client';

import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';

const subscribeReduced = (onChange: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** Whether someone asked their system for less motion. */
export const useReducedMotion = () =>
  useSyncExternalStore(
    subscribeReduced,
    () => matchMedia(REDUCED).matches,
    () => false,
  );

/** Whether an element is on the screen, or with `once`, whether it ever was. */
export function useInView(ref: RefObject<HTMLElement | null>, once = false) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (once && entry.isIntersecting) observer.disconnect();
      },
      // A bit of it has to be there, so it isn't over before anyone looks
      { rootMargin: '0px 0px -15% 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, once]);
  return inView;
}

/** Lets everything in it with `reveal-item` come in one after another, once it's scrolled to. */
export function Reveal({ id, className, children }: { id?: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, true);
  return (
    <div ref={ref} id={id} data-in-view={inView || undefined} className={className}>
      {children}
    </div>
  );
}

/**
 * Plays a demo: counts through its steps while it's on the screen, as long as each of them takes, and starts over after the last. With
 * less motion, it stays on the last step, which is why that one has to show everything.
 */
export function useSteps<T extends HTMLElement>(durations: number[], paused = false) {
  const ref = useRef<T>(null);
  const inView = useInView(ref);
  const reduced = useReducedMotion();
  const last = durations.length - 1;
  const [{ step, round }, setPosition] = useState({ step: 0, round: 0 });

  useEffect(() => {
    if (!inView || reduced || paused) return;
    const timer = setTimeout(
      () => setPosition((position) => (position.step >= last ? { step: 0, round: position.round + 1 } : { ...position, step: position.step + 1 })),
      durations[step],
    );
    return () => clearTimeout(timer);
  }, [durations, inView, last, paused, reduced, step]);

  // There can be fewer steps than before, like in another language
  return { ref, step: reduced ? last : Math.min(step, last), round, setStep: (next: number) => setPosition((position) => ({ ...position, step: next })) };
}
