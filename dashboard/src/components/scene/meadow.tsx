import { cn } from 'cn';
import { useId } from 'react';

import { Mascot } from '@/components/scene/mascot';

/**
 * The bot's own world, as on its profile banner (art/scenes.ts): a sky with clouds, hills and tall grass the mascot peeks out of. By day
 * in the light theme, and with a moon and stars in the dark one.
 */

/** How wide a piece of grass is that repeats, in blades. */
const BLADES = 24;

/** A row of grass that fills any width without being stretched, as one piece of it repeats. */
function Grass({ height, blade, seed, className }: { height: number; blade: number; seed: number; className: string }) {
  const id = useId();
  const width = BLADES * blade;
  const blades = Array.from({ length: BLADES }, (_, index) => {
    const x = index * blade;
    const top = height * (0.25 - 0.25 * Math.sin(index * blade * 0.37 + seed));
    const bend = top + (height - top) * 0.4;
    const points = [x, height, x + blade * 0.3, bend, x + blade / 2, top, x + blade * 0.7, bend, x + blade, height].map((value) => value.toFixed(1));
    return `L${points[0]} ${points[1]}Q${points[2]} ${points[3]} ${points[4]} ${points[5]}Q${points[6]} ${points[7]} ${points[8]} ${points[9]}`;
  });
  return (
    <svg
      aria-hidden
      width='100%'
      height={height}
      className={cn('absolute inset-x-0 bottom-0 h-(--height)', className)}
      style={{ '--height': `${height}px` } as React.CSSProperties}
    >
      <pattern id={id} width={width} height={height} patternUnits='userSpaceOnUse'>
        <path d={`M0 ${height}${blades.join('')}Z`} fill='currentColor' />
      </pattern>
      <rect width='100%' height={height} fill={`url(#${id})`} />
    </svg>
  );
}

/** The puffs a cloud is made of, as circles, on a flat base. */
const PUFFS = [
  [-4, 4, 22],
  [22, -12, 28],
  [50, -6, 25],
  [74, 6, 18],
  [34, 8, 24],
];

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox='-28 -42 124 78' aria-hidden className={cn('absolute animate-drift fill-(--cloud) motion-reduce:animate-none', className)}>
      {PUFFS.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} />
      ))}
      <rect x='-22' y='2' width='116' height='22' rx='11' />
    </svg>
  );
}

/** Where the stars are, mostly clear of the texts on the left, in percent of the width and height, and how big. */
const STARS = [
  [19, 8, 2],
  [36, 6, 3],
  [44, 18, 2],
  [52, 9, 2],
  [58, 28, 3],
  [66, 5, 2],
  [72, 20, 2],
  [88, 34, 2],
  [93, 8, 3],
  [97, 24, 2],
];

function Sky({ clouds }: { clouds: Clouds }) {
  return (
    <div aria-hidden className='absolute inset-0 -z-10'>
      <div className='absolute inset-0 opacity-0 dark:opacity-100'>
        {STARS.map(([left, top, size], index) => (
          <span
            key={left}
            // On phones the texts are everywhere but at the top
            className={cn('absolute animate-twinkle rounded-full bg-white motion-reduce:animate-none', top > 10 && 'max-sm:hidden')}
            style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `${(index % 5) * -0.8}s` }}
          />
        ))}
        <span
          className={cn(
            'absolute top-[10%] size-14 rounded-full bg-(--moon) shadow-[0_0_4rem_var(--moon)] max-sm:top-2 max-sm:right-4 max-sm:size-8',
            clouds === 'all' ? 'right-[46%]' : 'right-[8%]',
            clouds === 'none' && 'hidden',
          )}
        />
      </div>
      {clouds !== 'none' && (
        <>
          <Cloud className='top-[6%] left-[4%] w-28 max-sm:top-2 max-sm:w-12' />
          <Cloud className='top-[20%] left-[86%] w-20 opacity-60 [animation-delay:-4s] max-lg:hidden' />
        </>
      )}
      {clouds === 'all' && (
        <>
          <Cloud className='top-[16%] left-[40%] w-20 opacity-60 [animation-delay:-8s] max-lg:hidden' />
          <Cloud className='top-[5%] left-[62%] w-32 [animation-delay:-14s] max-lg:hidden' />
        </>
      )}
      <svg viewBox='0 0 1440 260' preserveAspectRatio='none' className='absolute inset-x-0 bottom-0 h-[45%] max-h-56 w-full'>
        <path d='M0 60C180 90 300 20 480 40S800 130 1000 80S1320 40 1440 70V260H0Z' className='fill-(--hill-far)' />
        <path d='M0 150C200 110 380 160 620 130S1060 70 1240 110S1400 140 1440 120V260H0Z' className='fill-(--hill-near)' />
      </svg>
    </div>
  );
}

/** Where clouds are, as they and the texts in the sky are both white: everywhere, only at the edges, or nowhere, which leaves out the moon too. */
type Clouds = 'all' | 'edges' | 'none';

interface MeadowProps {
  children: React.ReactNode;
  /** Where the mascot is and how big. It's left out without one. */
  mascot?: string;
  clouds?: Clouds;
  className?: string;
}

export function Meadow({ children, mascot, clouds = 'edges', className }: MeadowProps) {
  return (
    <div className={cn('relative isolate overflow-hidden bg-(image:--sky) text-white', className)}>
      <Sky clouds={clouds} />
      {children}
      <div aria-hidden className='pointer-events-none absolute inset-x-0 bottom-0 h-28'>
        <Grass height={112} blade={22} seed={3} className='text-(--grass-back)' />
        {mascot && <Mascot className={cn('absolute bottom-0', mascot)} />}
        <Grass height={72} blade={20} seed={11} className='text-(--grass-middle)' />
        <Grass height={40} blade={18} seed={7} className='text-(--grass-front)' />
      </div>
    </div>
  );
}
