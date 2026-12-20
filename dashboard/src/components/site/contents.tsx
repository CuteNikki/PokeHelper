'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { idOf } from '@/lib/headings';

/** How far a title may be off from where a link to it scrolls, in pixels, as zoom rounds. */
const SLACK = 2;

/** How far the page is scrolled when each part begins. The last ones may be too short to get to the top, so they share what's left to scroll. */
function startsOf(titles: string[], end: number) {
  const starts = titles.map((title) => {
    const heading = document.getElementById(idOf(title));
    if (!heading) return 0;
    return heading.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(heading).scrollMarginTop) - SLACK;
  });
  const reached = starts.filter((start) => start < end);
  const from = reached.at(-1) ?? 0;
  const left = starts.length - reached.length;
  return starts.map((start, index) => (index < reached.length ? start : from + ((end - from) * (index - reached.length + 1)) / (left + 1)));
}

/** Which ends of a list that scrolls fade out: those with more past them, like the home page's chat fades into its top. */
type Fade = 'none' | 'top' | 'bottom' | 'both';
const FADES: Record<Fade, string> = {
  none: '',
  top: 'mask-[linear-gradient(transparent,black_1.5rem)]',
  bottom: 'mask-[linear-gradient(black_calc(100%-1.5rem),transparent)]',
  both: 'mask-[linear-gradient(transparent,black_1.5rem,black_calc(100%-1.5rem),transparent)]',
};

/** The ends of a list with more of it past them. */
function fadeOf(list: HTMLElement): Fade {
  const above = list.scrollTop > SLACK;
  const below = list.scrollTop + list.clientHeight < list.scrollHeight - SLACK;
  return above && below ? 'both' : above ? 'top' : below ? 'bottom' : 'none';
}

/** Where following a link to a part scrolls the page: to its title, or as far as the page goes. */
function scrollTargetOf(title: string) {
  const heading = document.getElementById(idOf(title));
  if (!heading) return window.scrollY;
  const end = document.documentElement.scrollHeight - window.innerHeight;
  const top = heading.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(heading).scrollMarginTop);
  return Math.min(Math.max(0, top), end);
}

/** Links to the parts of a page, which stay in sight beside it and show how far it's read. */
export function Contents({ titles, className }: { titles: string[]; className?: string }) {
  const t = useTranslations('docs');
  const list = useRef<HTMLUListElement>(null);
  /** The part a link was followed to, and where that scrolls to. It stays the current one until a scroll ends somewhere else. */
  const followed = useRef<{ index: number; to: number }>(null);
  const [current, setCurrent] = useState(-1);
  const [fade, setFade] = useState<Fade>('none');

  useEffect(() => {
    const update = () => {
      const end = document.documentElement.scrollHeight - window.innerHeight;
      const starts = startsOf(titles, end);
      const at = window.scrollY;
      starts.forEach((start, index) => {
        const length = (starts[index + 1] ?? end) - start;
        const read = length > 0 ? Math.min(1, Math.max(0, (at - start) / length)) : Number(at >= start);
        (list.current?.children[index] as HTMLElement | undefined)?.style.setProperty('--read', String(read));
      });

      setCurrent(followed.current?.index ?? starts.findLastIndex((start) => start <= at));
    };
    // Scrolling is smooth, so on the way to a followed part the page passes others: only where it stops counts
    const stopped = () => {
      if (followed.current && Math.abs(followed.current.to - window.scrollY) > SLACK) followed.current = null;
      update();
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('scrollend', stopped);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('scrollend', stopped);
      window.removeEventListener('resize', update);
    };
  }, [titles]);

  // A long list scrolls on its own, fades where there's more of it, and keeps the current part in sight while the page is read
  useEffect(() => {
    const scroller = list.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => setFade(fadeOf(scroller)));
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const scroller = list.current;
    const item = scroller?.children[current] as HTMLElement | undefined;
    if (!scroller || !item) return;
    if (item.offsetTop < scroller.scrollTop) scroller.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > scroller.scrollTop + scroller.clientHeight)
      scroller.scrollTop = item.offsetTop + item.offsetHeight - scroller.clientHeight;
  }, [current]);

  return (
    <nav aria-label={t('onThisPage')} className={className}>
      {/* Below the header and its gap, and as far from the window's bottom as from the header */}
      <div className='sticky top-26 flex max-h-[calc(100svh-(--spacing(38)))] flex-col text-sm text-muted-foreground'>
        <ul
          ref={list}
          onScroll={(event) => setFade(fadeOf(event.currentTarget))}
          className={cn('relative min-h-0 overflow-y-auto overscroll-contain', FADES[fade])}
        >
          {titles.map((title, index) => (
            <li
              key={title}
              className='relative border-l-2 before:absolute before:inset-y-0 before:-left-0.5 before:w-0.5 before:origin-top before:scale-y-(--read,0) before:bg-primary dark:before:bg-ring'
            >
              <a
                href={`#${idOf(title)}`}
                aria-current={index === current ? 'location' : undefined}
                onClick={() => {
                  followed.current = { index, to: scrollTargetOf(title) };
                  setCurrent(index);
                }}
                className='block py-1.5 pl-5 transition-colors hover:text-foreground aria-[current]:text-primary dark:aria-[current]:text-ring'
              >
                {title}
              </a>
            </li>
          ))}
        </ul>
        <a href='#top' className='mt-5 inline-flex shrink-0 items-center gap-1.5 self-start py-1.5 transition-colors hover:text-foreground'>
          <ArrowUp className='size-3.5' />
          {t('top')}
        </a>
      </div>
    </nav>
  );
}
