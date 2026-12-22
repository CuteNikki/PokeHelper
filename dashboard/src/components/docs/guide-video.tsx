'use client';

import { Pause, Play } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { cn } from 'cn';
import { useEffect, useRef, useState } from 'react';

import { useInView, useReducedMotion } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { useHydrated } from '@/hooks/use-hydrated';

/** The size the guides are recorded in by the bot's src/scripts/guides, so the page keeps their place before they load. */
const SIZE = { width: 1280, height: 808 };
const LANGUAGES = ['en', 'de'];

/** Where a recorded guide is, in a language and theme, as a video or its still. */
const sourceOf = (base: string, name: string, language: string, theme: 'light' | 'dark', kind: 'mp4' | 'webp') =>
  `${base}/${LANGUAGES.includes(language) ? language : 'en'}/${name}-${theme}.${kind}`;

/**
 * A recorded guide of the dashboard with its captions, in the page's language and theme. It plays like a GIF while it's on the screen,
 * muted and over and over, and can be paused. For those who asked for less motion it waits on its last frame until it's played.
 * `base` is where the recordings are, without a slash at the end.
 */
export function GuideVideo({ base, name, label, className }: { base: string; name: string; label: string; className?: string }) {
  const t = useTranslations('docs.video');
  const language = useLocale();
  const { resolvedTheme } = useTheme();
  const hydrated = useHydrated();
  const reduced = useReducedMotion();
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const inView = useInView(frame);
  // Until someone presses the button, it plays unless they asked for less motion
  const [chosen, setChosen] = useState<boolean | null>(null);
  const playing = chosen ?? !reduced;
  const theme = !hydrated ? null : resolvedTheme === 'dark' ? 'dark' : resolvedTheme === 'light' ? 'light' : null;

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // Browsers may refuse to play, like to save data, and then it stays on its still
    if (playing && inView) {
      element.play().catch((error: unknown) => {
        // Paused or replaced before it started, like after scrolling past it, isn't refused
        if (!(error instanceof DOMException && error.name === 'AbortError')) setChosen(false);
      });
    } else element.pause();
  }, [playing, inView, language, theme]);

  return (
    <div ref={frame} role='group' aria-label={label} className={cn('relative overflow-hidden', className)}>
      {/* The stills, picked by the theme with CSS, so the right one is there before the page knows its theme */}
      {(['light', 'dark'] as const).map((still) => (
        // eslint-disable-next-line @next/next/no-img-element -- made in its size, and next/image would add nothing
        <img
          key={still}
          src={sourceOf(base, name, language, still, 'webp')}
          alt=''
          width={SIZE.width}
          height={SIZE.height}
          loading='lazy'
          className={cn('h-auto w-full', still === 'light' ? 'dark:hidden' : 'hidden dark:block')}
        />
      ))}
      {theme && (
        <video
          key={`${language}-${theme}`}
          ref={video}
          src={sourceOf(base, name, language, theme, 'mp4')}
          poster={sourceOf(base, name, language, theme, 'webp')}
          width={SIZE.width}
          height={SIZE.height}
          muted
          loop
          playsInline
          preload='none'
          aria-hidden
          className='absolute inset-0 size-full'
        />
      )}
      <Button
        type='button'
        variant='secondary'
        size='icon'
        aria-label={playing ? t('pause') : t('play')}
        onClick={() => setChosen(!playing)}
        className='absolute top-3 right-3 shadow-md'
      >
        {playing ? <Pause /> : <Play />}
      </Button>
    </div>
  );
}
