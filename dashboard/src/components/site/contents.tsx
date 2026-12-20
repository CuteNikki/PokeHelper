'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { ArrowUp, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { idOf, type TitleGroup, withoutYear } from '@/lib/headings';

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

/** The line beside each row, which fills as far as its part is read. */
const LINE =
  'relative border-l-2 before:absolute before:inset-y-0 before:-left-0.5 before:w-0.5 before:origin-top before:scale-y-(--read,0) before:bg-primary dark:before:bg-ring';
const ROW = 'py-1.5 transition-colors hover:text-foreground';
const CURRENT = 'text-primary dark:text-ring';

/** Whether a group folds: it has parts under it, unlike one that's a single part of the same name, like a changelog entry for a whole month. */
const folds = (group: TitleGroup) => group.titles.length > 1 || group.titles[0] !== group.name;

interface ContentsProps {
  titles: string[];
  /** The parts under names that fold, like the changelog's days under their months. Without them, each part is a row. */
  groups?: TitleGroup[];
  className?: string;
}

/** Links to the parts of a page, which stay in sight beside it and show how far it's read. */
export function Contents({ titles, groups: given, className }: ContentsProps) {
  const t = useTranslations('docs');
  const groups = useMemo(() => given ?? titles.map((title) => ({ name: title, titles: [title] })), [given, titles]);
  const list = useRef<HTMLUListElement>(null);
  /** Each part's row, while it's shown, and each folding group's. */
  const rows = useRef<(HTMLElement | null)[]>([]);
  const heads = useRef(new Map<string, HTMLElement>());
  /** How far each part is read, so a group's line can be filled when it's opened or closed. */
  const reads = useRef<number[]>([]);
  /** The part a link was followed to, and where that scrolls to. It stays the current one until a scroll ends somewhere else. */
  const followed = useRef<{ index: number; to: number }>(null);
  const [current, setCurrent] = useState(-1);
  const [fade, setFade] = useState<Fade>('none');
  /** The groups opened or closed by hand. The others are open while they have the current part, or the first one before any has. */
  const [toggled, setToggled] = useState(() => new Map<string, boolean>());
  const firstOf = useMemo(() => groups.map((_, index) => groups.slice(0, index).reduce((count, group) => count + group.titles.length, 0)), [groups]);
  const groupOf = (index: number) => firstOf.findLastIndex((first) => first <= index);
  const currentGroup = groups[groupOf(current)]?.name ?? groups[0]?.name;
  const isOpen = useCallback((name: string) => toggled.get(name) ?? name === currentGroup, [toggled, currentGroup]);

  /** A folding group's line: full once it's begun while it's open, as its parts show the rest, and how much of it is read while it's closed. */
  const fillHeads = useCallback(() => {
    groups.forEach((group, index) => {
      const head = heads.current.get(group.name);
      if (!head) return;
      const own = reads.current.slice(firstOf[index], (firstOf[index] ?? 0) + group.titles.length);
      const read = isOpen(group.name) ? Number((own[0] ?? 0) > 0) : own.reduce((sum, each) => sum + each, 0) / own.length;
      head.style.setProperty('--read', String(read));
    });
  }, [groups, firstOf, isOpen]);
  // The scroll listener fills them as it's read, and this as they open and close
  const fill = useRef(fillHeads);
  useEffect(() => {
    fill.current = fillHeads;
    fillHeads();
  }, [fillHeads]);

  useEffect(() => {
    const update = () => {
      const end = document.documentElement.scrollHeight - window.innerHeight;
      const starts = startsOf(titles, end);
      const at = window.scrollY;
      reads.current = starts.map((start, index) => {
        const length = (starts[index + 1] ?? end) - start;
        const read = length > 0 ? Math.min(1, Math.max(0, (at - start) / length)) : Number(at >= start);
        rows.current[index]?.style.setProperty('--read', String(read));
        return read;
      });
      fill.current();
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
    const item = rows.current[current] ?? (currentGroup ? heads.current.get(currentGroup) : undefined);
    if (!scroller || !item) return;
    const box = scroller.getBoundingClientRect();
    const top = item.getBoundingClientRect().top - box.top + scroller.scrollTop;
    if (top < scroller.scrollTop) scroller.scrollTop = top;
    else if (top + item.offsetHeight > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = top + item.offsetHeight - scroller.clientHeight;
  }, [current, currentGroup, toggled]);

  const toggle = (name: string) => setToggled((before) => new Map(before).set(name, !isOpen(name)));

  const link = (title: string, index: number, label: string, indent: string) => (
    <li key={title} ref={(row) => void (rows.current[index] = row)} className={LINE}>
      <a
        href={`#${idOf(title)}`}
        aria-current={index === current ? 'location' : undefined}
        onClick={() => {
          followed.current = { index, to: scrollTargetOf(title) };
          setCurrent(index);
        }}
        className={cn('block aria-[current]:text-primary dark:aria-[current]:text-ring', ROW, indent)}
      >
        {label}
      </a>
    </li>
  );

  return (
    <nav aria-label={t('onThisPage')} className={className}>
      {/* Below the header and its gap, and as far from the window's bottom as from the header */}
      <div className='sticky top-26 flex max-h-[calc(100svh-(--spacing(38)))] flex-col text-sm text-muted-foreground'>
        <ul
          ref={list}
          onScroll={(event) => setFade(fadeOf(event.currentTarget))}
          className={cn('relative min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain', FADES[fade])}
        >
          {groups.map((group, groupIndex) => {
            const first = firstOf[groupIndex] ?? 0;
            if (!folds(group)) return link(group.name, first, group.name, 'pl-5');
            const opened = isOpen(group.name);
            return (
              <li key={group.name}>
                <div ref={(head) => void (head ? heads.current.set(group.name, head) : heads.current.delete(group.name))} className={LINE}>
                  <button
                    type='button'
                    aria-expanded={opened}
                    onClick={() => toggle(group.name)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 pl-5 text-left',
                      ROW,
                      !opened && currentGroup === group.name && current >= 0 && CURRENT,
                    )}
                  >
                    {group.name}
                    <ChevronRight className={cn('size-3.5 shrink-0 transition-transform', opened && 'rotate-90')} />
                  </button>
                </div>
                {opened && <ul>{group.titles.map((title, index) => link(title, first + index, withoutYear(title), 'pl-9'))}</ul>}
              </li>
            );
          })}
        </ul>
        <a href='#top' className='mt-5 inline-flex shrink-0 items-center gap-1.5 self-start py-1.5 transition-colors hover:text-foreground'>
          <ArrowUp className='size-3.5' />
          {t('top')}
        </a>
      </div>
    </nav>
  );
}
