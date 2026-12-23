'use client';

import { Maximize, Minimize, Pause, Play } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { cn } from 'cn';
import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { useInView, useReducedMotion } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { useHydrated } from '@/hooks/use-hydrated';
import { videoTime } from '@/lib/video-time';

/** The size the guides are recorded in by the bot's src/scripts/guides, so the page keeps their place before they load. */
const SIZE = { width: 1280, height: 808 };
const LANGUAGES = ['en', 'de'];
/** How fast it can play, in the order the button goes through them. */
const SPEEDS = [1, 1.5, 2, 0.5];
/** How exact the timeline is, and how far the arrow keys go, in seconds. */
const STEP = 0.05;
const SKIP = 2;

/** Where a recorded guide is, in a language and theme, as a video or its still. */
const sourceOf = (base: string, name: string, language: string, theme: 'light' | 'dark', kind: 'mp4' | 'webp') =>
  `${base}/${LANGUAGES.includes(language) ? language : 'en'}/${name}-${theme}.${kind}`;

const subscribeFullscreen = (onChange: () => void) => {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
};

/** Whether an element fills the screen, and a way to switch that, which phones may not have. */
function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const isFull = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement !== null && document.fullscreenElement === ref.current,
    () => false,
  );
  const isPossible = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenEnabled,
    () => true,
  );
  // One that's refused changes nothing, so there's nothing to say
  const toggle = () => void (isFull ? document.exitFullscreen() : ref.current?.requestFullscreen())?.catch(() => undefined);
  return { isFull, isPossible, toggle };
}

interface TimelineProps {
  video: RefObject<HTMLVideoElement | null>;
  onSeek: (time: number) => void;
  /** Told while the handle is held, as it waits until it's let go. */
  onHold: (isHeld: boolean) => void;
}

/** Where the video is, which can be dragged. Apart from the rest, as it changes with every frame. */
function Timeline({ video, onSeek, onHold }: TimelineProps) {
  const t = useTranslations('docs.video');
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      setTime(element.currentTime);
      setDuration(Number.isFinite(element.duration) ? element.duration : 0);
      if (!element.paused) frame = requestAnimationFrame(follow);
    };
    follow();
    const events = ['loadedmetadata', 'play', 'pause', 'seeked'] as const;
    for (const event of events) element.addEventListener(event, follow);
    return () => {
      cancelAnimationFrame(frame);
      for (const event of events) element.removeEventListener(event, follow);
    };
  }, [video]);

  function seek(to: number) {
    const at = Math.min(Math.max(to, 0), duration);
    onSeek(at);
    setTime(at);
  }

  return (
    <>
      <Slider
        aria-label={t('timeline')}
        aria-valuetext={t('position', { time: videoTime(time), duration: videoTime(duration) })}
        min={0}
        max={duration || 1}
        step={STEP}
        value={[time]}
        disabled={duration === 0}
        className='order-first h-8 basis-full px-1.5 @md/video:order-0 @md/video:flex-1 @md/video:basis-0'
        onValueChange={([to = 0]) => {
          onHold(true);
          seek(to);
        }}
        onValueCommit={() => onHold(false)}
        // Nothing is committed when it's let go where it was picked up
        onLostPointerCapture={() => onHold(false)}
        onKeyDown={(event) => {
          const by = { ArrowLeft: -SKIP, ArrowDown: -SKIP, ArrowRight: SKIP, ArrowUp: SKIP }[event.key];
          if (by === undefined) return;
          // The slider's own steps are far too small for keys
          event.preventDefault();
          seek(time + by);
        }}
      />
      <span aria-hidden className='mr-auto shrink-0 text-sm text-muted-foreground tabular-nums @md/video:mr-0'>
        {videoTime(time)} / {videoTime(duration)}
      </span>
    </>
  );
}

/**
 * A recorded guide of the dashboard with its captions, in the page's language and theme. It plays like a GIF while it's on the screen,
 * muted and over and over, with controls under it, so they never cover the captions. For those who asked for less motion it waits on its
 * last frame until it's played. `base` is where the recordings are, without a slash at the end.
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
  const { isFull, isPossible, toggle: toggleFull } = useFullscreen(frame);
  // Until someone presses the button, it plays unless they asked for less motion
  const [chosen, setChosen] = useState<boolean | null>(null);
  const [isHeld, setIsHeld] = useState(false);
  const [speed, setSpeed] = useState(1);
  const playing = chosen ?? !reduced;
  const theme = !hydrated ? null : resolvedTheme === 'dark' ? 'dark' : resolvedTheme === 'light' ? 'light' : null;

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // Browsers may refuse to play, like to save data, and then it stays on its still
    if (playing && inView && !isHeld) {
      element.play().catch((error: unknown) => {
        // Paused or replaced before it started, like after scrolling past it, isn't refused
        if (!(error instanceof DOMException && error.name === 'AbortError')) setChosen(false);
      });
    } else element.pause();
  }, [playing, inView, isHeld, language, theme]);

  useEffect(() => {
    if (!video.current) return;
    video.current.playbackRate = speed;
    // Kept once another one loads into it
    video.current.defaultPlaybackRate = speed;
  }, [speed, language, theme]);

  const toggle = () => setChosen(!playing);
  const seek = (time: number) => {
    if (video.current) video.current.currentTime = time;
  };

  return (
    <div
      ref={frame}
      role='group'
      aria-label={label}
      className={cn('@container/video flex flex-col overflow-hidden bg-card', className, isFull && 'rounded-none border-0')}
    >
      <div className={cn('relative', isFull && 'min-h-0 flex-1')}>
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
            className={cn('h-auto w-full', isFull ? 'hidden' : still === 'light' ? 'dark:hidden' : 'hidden dark:block')}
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
            preload='metadata'
            aria-hidden
            onClick={toggle}
            className='absolute inset-0 size-full object-contain'
          />
        )}
      </div>
      <div className='flex flex-wrap items-center gap-x-2 border-t px-2 py-1.5'>
        <Button type='button' variant='ghost' size='icon' aria-label={t(playing ? 'pause' : 'play')} onClick={toggle}>
          {playing ? <Pause /> : <Play />}
        </Button>
        <Timeline key={`${language}-${theme}`} video={video} onSeek={seek} onHold={setIsHeld} />
        <Button
          type='button'
          variant='ghost'
          aria-label={t('speed', { speed })}
          className='w-12 px-0 tabular-nums'
          onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)}
        >
          {speed}x
        </Button>
        {isPossible && (
          <Button type='button' variant='ghost' size='icon' aria-label={t(isFull ? 'exitFullscreen' : 'fullscreen')} onClick={toggleFull}>
            {isFull ? <Minimize /> : <Maximize />}
          </Button>
        )}
      </div>
    </div>
  );
}
