import { cn } from 'cn';

import { InStep } from '@/components/scene/in-step';
import { SeasonFar, SeasonMoving } from '@/components/scene/season-sky';

/** The puffs of a cloud, as circles on a flat base. */
const PUFFS = [
  [-4, 4, 22],
  [22, -12, 28],
  [50, -6, 25],
  [74, 6, 18],
  [34, 8, 24],
];

/** Clouds on their way over the sky: how high, how big, and how far along they already are, in seconds. */
const CLOUDS = [
  { top: '9%', size: 'w-32', at: 12, opacity: 'opacity-90' },
  { top: '20%', size: 'w-20', at: 38, opacity: 'opacity-60' },
  { top: '6%', size: 'w-24', at: 66, opacity: 'opacity-70' },
  { top: '15%', size: 'w-36', at: 95, opacity: 'opacity-80' },
];

/** Little lights over the hills: from the left and the bottom in percent, and when they start. */
const LIGHTS = [
  [6, 22, 0],
  [14, 12, 3],
  [27, 18, 6],
  [38, 9, 1.5],
  [47, 24, 4.5],
  [56, 13, 7],
  [68, 20, 2.5],
  [79, 10, 5.5],
  [88, 25, 0.8],
  [95, 14, 3.8],
];

const STARS = [
  [5, 14],
  [13, 7],
  [21, 22],
  [33, 10],
  [42, 18],
  [51, 6],
  [60, 15],
  [71, 8],
  [80, 20],
  [89, 9],
  [96, 24],
];

/**
 * The bot's world, as a background: hills in tints of one blue, or of the season the bot wears, with stars in the dark theme. Filling a screen, it ends in the page's own
 * background and falls behind while scrolling. As a banner, it does neither.
 * @param under Whether the hills are always the same height, so there's a place above them that's free for text.
 */
export function Landscape({ banner = false, under = false }: { banner?: boolean; under?: boolean }) {
  return (
    <InStep
      className={cn(
        'pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-linear-to-b from-dawn to-background',
        banner ? 'rounded-[inherit] to-130%' : 'to-85%',
        // The other designs have one color there, and the playground keeps the season's sky on it
        'playground:bg-canvas playground:bg-none planner:bg-canvas planner:bg-none dex:bg-canvas dex:bg-none',
      )}
    >
      <div className='absolute inset-0 hidden dark:block planner:hidden dex:hidden'>
        {STARS.map(([left, top], index) => (
          <span
            key={left}
            className='absolute size-0.5 animate-twinkle rounded-full bg-white motion-reduce:animate-none'
            style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${(index % 5) * -0.8}s` }}
          />
        ))}
      </div>
      <SeasonFar className={cn('planner:hidden dex:hidden', !banner && 'parallax [--depth:14rem]')} />
      <div className={cn('absolute inset-0 dark:opacity-15 playground:hidden planner:hidden dex:hidden', !banner && 'parallax [--depth:12rem]')}>
        {CLOUDS.map(({ top, size, at, opacity }) => (
          <svg
            key={at}
            viewBox='-28 -42 124 78'
            className={cn('absolute left-0 animate-cross fill-cloud motion-reduce:hidden', size, opacity)}
            style={{ top, animationDelay: `-${at}s` }}
          >
            {PUFFS.map(([x, y, r]) => (
              <circle key={x} cx={x} cy={y} r={r} />
            ))}
            <rect x='-22' y='2' width='116' height='22' rx='11' />
          </svg>
        ))}
      </div>
      {/* Behind the hills, so what falls disappears behind them rather than at the bottom edge */}
      <div className='absolute inset-0 playground:opacity-25 planner:hidden dex:hidden'>
        <SeasonMoving />
      </div>
      <div className={cn('absolute inset-x-0 bottom-0 playground:hidden planner:hidden dex:hidden', under ? 'h-96' : 'h-full')}>
        <svg
          viewBox='0 0 1440 300'
          preserveAspectRatio='none'
          className={cn('absolute inset-x-0 bottom-0 w-full fill-ridge-far', banner ? 'h-[42%]' : 'h-[34%] parallax [--depth:8rem]')}
        >
          <path d='M0 110C160 60 280 40 430 90S700 190 880 130S1180 10 1440 80V300H0Z' />
        </svg>
        <svg
          viewBox='0 0 1440 300'
          preserveAspectRatio='none'
          className={cn('absolute inset-x-0 bottom-0 w-full fill-ridge-near', banner ? 'h-[24%]' : 'h-[24%] parallax [--depth:4rem]')}
        >
          <path d='M0 90C220 170 420 150 640 90S1080 30 1440 140V300H0Z' />
        </svg>
        {LIGHTS.map(([left, bottom, delay]) => (
          <span
            key={left}
            className='absolute size-1.5 animate-rise rounded-full bg-glow shadow-[0_0_0.75rem_0.125rem_white] shadow-glow motion-reduce:hidden dark:shadow-glow/60'
            style={{ left: `${left}%`, bottom: `${bottom}%`, animationDelay: `${delay}s` }}
          />
        ))}
        {!banner && (
          <svg viewBox='0 0 1440 120' preserveAspectRatio='none' className='absolute inset-x-0 -bottom-px h-[10%] w-full fill-background'>
            <path d='M0 70C240 10 520 20 760 60S1220 110 1440 50V120H0Z' />
          </svg>
        )}
      </div>
    </InStep>
  );
}
