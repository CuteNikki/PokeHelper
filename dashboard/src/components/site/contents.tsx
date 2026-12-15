'use client';

import { useTranslations } from 'next-intl';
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

/** Links to the parts of a page, which stay in sight beside it and show how far it's read. */
export function Contents({ titles, className }: { titles: string[]; className?: string }) {
  const t = useTranslations('docs');
  const list = useRef<HTMLUListElement>(null);
  /** The part a link was followed to, and where that led. It stays the current one until the page is scrolled from there. */
  const followed = useRef<{ index: number; at?: number }>(null);
  const [current, setCurrent] = useState(-1);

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

      if (followed.current) {
        followed.current.at ??= at;
        if (Math.abs(followed.current.at - at) > SLACK) followed.current = null;
      }
      setCurrent(followed.current?.index ?? starts.findLastIndex((start) => start <= at));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [titles]);

  return (
    <nav aria-label={t('onThisPage')} className={className}>
      <ul ref={list} className='sticky top-26 text-sm text-muted-foreground'>
        {titles.map((title, index) => (
          <li
            key={title}
            className='relative border-l-2 before:absolute before:inset-y-0 before:-left-0.5 before:w-0.5 before:origin-top before:scale-y-(--read,0) before:bg-primary dark:before:bg-ring'
          >
            <a
              href={`#${idOf(title)}`}
              aria-current={index === current ? 'location' : undefined}
              onClick={() => {
                followed.current = { index };
                setCurrent(index);
              }}
              className='block py-1.5 pl-5 transition-colors hover:text-foreground aria-[current]:text-primary dark:aria-[current]:text-ring'
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
