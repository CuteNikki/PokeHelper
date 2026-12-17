import { cn } from 'cn';
import { useId } from 'react';

import { SeasonHat } from '@/components/scene/season-hat';

const EAR = 'M-30 30Q-26 -60 0 -78Q26 -60 30 30Z';
const BODY = 'M-128 80C-140 20 -128 -60 -96 -118C-70 -162 -38 -175 0 -175C38 -175 70 -162 96 -118C128 -60 140 20 128 80Z';
const SIDES = [-1, 1];

/** Moves with where it looks (`--look-x` and `--look-y`, from -1 to 1), by `--reach`. More in front means further, so the face seems to turn. */
const LOOKS = '[translate:calc(var(--look-x,0)*var(--reach))_calc(var(--look-y,0)*var(--reach))]';

/**
 * The bot's mascot, with the shapes and colors of its profile picture (art/draw.ts), and what it wears there in the season. It blinks, and
 * its feet belong in the grass.
 */
export function Mascot({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox='-130 -240 260 320' aria-hidden className={cn('overflow-visible', className)}>
      <defs>
        <clipPath id={`${id}-ear`}>
          <path d={EAR} />
        </clipPath>
        <clipPath id={`${id}-body`}>
          <path d={BODY} />
        </clipPath>
        <linearGradient id={`${id}-shade`} gradientUnits='userSpaceOnUse' x1='-30' y1='0' x2='-125' y2='0'>
          <stop className='[stop-color:var(--mascot-shade)]' stopOpacity='0' />
          <stop className='[stop-color:var(--mascot-shade)]' offset='1' />
        </linearGradient>
      </defs>
      {SIDES.map((side) => (
        <g key={side} transform={`translate(${side * 62} -150) rotate(${side * 18})`}>
          <path d={EAR} className='fill-(--mascot)' />
          <rect x='-40' y='-90' width='80' height='48' clipPath={`url(#${id}-ear)`} className='fill-(--mascot-ear)' />
        </g>
      ))}
      <path d={BODY} className='fill-(--mascot)' />
      {/* A paler tummy, see-through white, so it suits whatever color the body has */}
      <ellipse cx='0' cy='22' rx='74' ry='58' fill='#fff' fillOpacity='0.55' clipPath={`url(#${id}-body)`} />
      <path d={BODY} fill={`url(#${id}-shade)`} />
      <g className={cn(LOOKS, '[--reach:14px]')}>
        <g className='origin-[0_-95px] animate-blink fill-(--mascot-face) motion-reduce:animate-none'>
          {SIDES.map((side) => (
            <g key={side}>
              <ellipse cx={side * 42} cy='-95' rx='15' ry='19' />
              {/* The light caught in it, a big one up on the right where the light comes from and a small one down on the left, like on its
                  profile picture. They go where the eye goes, rather than looking around inside it */}
              <circle cx={side * 42 + 5} cy='-101' r='5' fill='#fff' />
              <circle cx={side * 42 - 5} cy='-87' r='2.4' fill='#fff' />
            </g>
          ))}
        </g>
      </g>
      <g className={cn(LOOKS, '[--reach:8px]')}>
        {SIDES.map((side) => (
          <ellipse key={side} cx={side * 70} cy='-68' rx='16' ry='10' className='fill-(--mascot-blush)' />
        ))}
        <path d='M-20 -74Q-10 -58 0 -70Q10 -58 20 -74' fill='none' strokeWidth='9' strokeLinejoin='round' className='stroke-(--mascot-face)' />
      </g>
      <SeasonHat looks={cn(LOOKS, '[--reach:14px]')} />
    </svg>
  );
}
