'use client';

import type { ThemeName } from 'bot/api';
import { cn } from 'cn';

import { heartPath } from '@/components/scene/season-hat';
import { useSeason } from '@/components/season';

/**
 * The season's sky in the landscape, like on the bot's banner: something far away, like the sun or a moon, and things on their way
 * through it, like snow or leaves. They're spread evenly across, and the rest, like how fast each goes and where on its way it starts,
 * looks random but comes out the same on the server and in the browser.
 */

const GOLDEN = 0.618_034;
/** Where the nth thing goes across, from 0 to 1: never in step with its neighbors, so they don't bunch up or leave gaps. */
const across = (index: number) => (index * GOLDEN) % 1;

/** What a random-looking number is for, so each comes out unrelated to the others of the same thing. */
const ASPECT = { duration: 1, start: 2, pace: 3, size: 4, height: 5 } as const;
type Aspect = keyof typeof ASPECT;
/** The multipliers of a well-known 32-bit integer hash, which mixes every bit of its input into every bit of its output. */
const MIX = [0x9e3779b1, 0x85ebca77, 0x2c1b3c6d, 0x297a2d39];
const UINT32 = 2 ** 32;

/**
 * A number from 0 to 1 for an aspect of the nth thing, which looks random. Not a sequence like `across`: numbers drawn from one would
 * move in step with each other, which lined things up, the ones further right further down on their way.
 */
function chance(index: number, aspect: Aspect) {
  let hash = Math.imul(index + 1, MIX[0]!) ^ Math.imul(ASPECT[aspect], MIX[1]!);
  hash = Math.imul(hash ^ (hash >>> 15), MIX[2]!);
  hash = Math.imul(hash ^ (hash >>> 12), MIX[3]!);
  return ((hash ^ (hash >>> 15)) >>> 0) / UINT32;
}
/** Between `from` and `to`, for an aspect of the nth thing. */
const between = (index: number, aspect: Aspect, from: number, to: number) => from + chance(index, aspect) * (to - from);

const PERCENT = 100;
const SIDES = [-1, 1];

/** Where each of `count` things starts and how long its way takes, in seconds, started at a different point of its way. */
function spread(count: number, slowest: number, fastest: number) {
  return Array.from({ length: count }, (_, index) => {
    const duration = between(index, 'duration', fastest, slowest);
    return {
      index,
      left: `${across(index) * PERCENT}%`,
      duration: `${duration}s`,
      delay: `${-chance(index, 'start') * duration}s`,
      // Its swaying or turning, at a pace of its own
      pace: `${between(index, 'pace', 2, 5)}s`,
      size: chance(index, 'size'),
    };
  });
}

/** Falling from the top to the bottom, swaying from side to side, and turning when `twirl`, like snow, petals or confetti. */
function Falling({
  count,
  slowest,
  fastest,
  twirl = false,
  render,
}: {
  count: number;
  slowest: number;
  fastest: number;
  twirl?: boolean;
  render: (index: number, size: number) => React.ReactNode;
}) {
  return spread(count, slowest, fastest).map(({ index, left, duration, delay, pace, size }) => (
    <span key={index} className='absolute top-0 animate-fall' style={{ left, animationDuration: duration, animationDelay: delay }}>
      <span className='block animate-sway' style={{ animationDuration: pace, animationDelay: delay }}>
        <span className={cn('block', twirl && 'animate-twirl')} style={{ animationDuration: pace }}>
          {render(index, size)}
        </span>
      </span>
    </span>
  ));
}

/** Snowflakes from 5 to 9 pixels, with a blue edge and a shadow in the light theme, so they show in a pale sky too. */
const FLAKE = { smallest: 5, biggest: 9 };

function Snow() {
  return (
    <Falling
      count={28}
      slowest={18}
      fastest={9}
      render={(_, size) => {
        const width = FLAKE.smallest + size * (FLAKE.biggest - FLAKE.smallest);
        return (
          <span
            className='block rounded-full bg-white shadow-[0_0_0_1.5px_rgb(120_150_210/0.6),0_1px_3px_rgb(80_110_170/0.4)] dark:shadow-none'
            style={{ width, height: width }}
          />
        );
      }}
    />
  );
}

const PETAL_COLORS = ['#ffb7d5', '#ffc9de', '#ff9fc4'];

function Petals() {
  return (
    <Falling
      count={16}
      slowest={20}
      fastest={11}
      twirl
      render={(index) => <span className='block h-2 w-3 rounded-[100%_0]' style={{ backgroundColor: PETAL_COLORS[index % PETAL_COLORS.length] }} />}
    />
  );
}

const LEAF_COLORS = ['#e8590c', '#d9480f', '#f59f00', '#b23a1c'];

function Leaves() {
  return (
    <Falling
      count={14}
      slowest={18}
      fastest={10}
      twirl
      render={(index) => (
        <svg viewBox='-14 -14 28 28' className='w-4'>
          <path d='M0 -12Q10 0 0 12Q-10 0 0 -12Z' fill={LEAF_COLORS[index % LEAF_COLORS.length]} />
          <path d='M0 -10V14' stroke='rgba(80,30,10,0.55)' strokeWidth='1.5' />
        </svg>
      )}
    />
  );
}

const CONFETTI_COLORS = ['#ff6fae', '#ffd23f', '#7ee3ff', '#9775fa', '#69db7c'];

function Confetti() {
  return (
    <Falling
      count={24}
      slowest={14}
      fastest={8}
      twirl
      render={(index) => <span className='block h-2.5 w-1.5 rounded-xs' style={{ backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length] }} />}
    />
  );
}

const HEART_COLORS = ['#ff4f86', '#ff8fb8', '#f06595'];

/** Hearts rising from the hills and fading on their way up. */
function Hearts() {
  return spread(12, 14, 8).map(({ index, left, duration, delay, pace }) => (
    <span key={index} className='absolute top-full animate-float' style={{ left, animationDuration: duration, animationDelay: delay }}>
      <span className='block animate-sway' style={{ animationDuration: pace }}>
        <svg viewBox='-12 -12 24 24' className='w-4'>
          <path d={heartPath(0, 0, 10)} fill={HEART_COLORS[index % HEART_COLORS.length]} />
        </svg>
      </span>
    </span>
  ));
}

/** Flying across the sky, bobbing up and down: how many, how high they go, in percent from the top, and their own look. */
function Flying({
  count,
  highest,
  lowest,
  slowest,
  fastest,
  render,
}: {
  count: number;
  highest: number;
  lowest: number;
  slowest: number;
  fastest: number;
  render: (index: number) => React.ReactNode;
}) {
  return spread(count, slowest, fastest).map(({ index, duration, delay, pace }) => (
    <span
      key={index}
      className='absolute left-0 animate-fly'
      style={{ top: `${between(index, 'height', highest, lowest)}%`, animationDuration: duration, animationDelay: delay }}
    >
      <span className='block animate-bob' style={{ animationDuration: pace }}>
        {render(index)}
      </span>
    </span>
  ));
}

/** A wing, the right one, from the bat's side at x 0 and y 0, where it folds when flapping. */
const BAT_WING = 'M4 0Q20 -26 46 -14Q38 -4 40 6Q30 0 26 8Q16 2 4 8Z';

/** A little bat like on the bot's Halloween banner (art/themes/halloween.ts), its wings flapping from its sides. */
function Bat() {
  return (
    <svg viewBox='-48 -26 96 42' className='w-10 fill-[#1a0f2e]'>
      {SIDES.map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d={BAT_WING} className='origin-[0_0] animate-flap motion-reduce:animate-none' />
        </g>
      ))}
      <ellipse cy='2' rx='9' ry='12' />
      {SIDES.map((side) => (
        <path key={side} d={`M${side * 3} -8L${side * 8} -18L${side * 9} -6Z`} />
      ))}
    </svg>
  );
}

const BUTTERFLY_COLORS = ['#ffd43b', '#d0bfff', '#ffc9de'];

function Butterfly({ color }: { color: string }) {
  return (
    <svg viewBox='-14 -12 28 24' className='w-9'>
      <g className='origin-[0_0] animate-fold motion-reduce:animate-none' fill={color}>
        <ellipse cx='-6' cy='-4' rx='7' ry='6' />
        <ellipse cx='6' cy='-4' rx='7' ry='6' />
        <ellipse cx='-5' cy='5' rx='5' ry='4' />
        <ellipse cx='5' cy='5' rx='5' ry='4' />
      </g>
      <rect x='-1' y='-8' width='2' height='16' rx='1' fill='#5a3a2a' />
    </svg>
  );
}

function Gull() {
  return (
    <svg viewBox='-20 -8 40 16' className='w-7'>
      <path d='M-18 -2Q-9 -9 0 2Q9 -9 18 -2' fill='none' stroke='#5b6b8c' strokeWidth='2.5' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  );
}

const SPARK_COLORS = ['#ffd75e', '#ff6fae', '#7ee3ff'];
const SPARKS = 16;
/** The rings of sparks of a firework, how far out each goes and how big its sparks are. */
const RINGS = [
  { reach: '-4.5rem', size: 'size-2' },
  { reach: '-2.5rem', size: 'size-1.5' },
];
/** Where fireworks go off, in percent from the left and the top, clear of the middle where the heading usually is. */
const FIREWORKS = [
  [72, 14],
  [86, 28],
  [58, 8],
];
/** How long from one firework going off to the next time it does, in seconds, each starting a bit after the one before. */
const FIREWORK_EVERY = 4.5;

/** Hidden until each one first goes off: waiting for its turn, it isn't moving yet, so it would show burst out in full. */
function Fireworks() {
  return FIREWORKS.map(([left, top], index) => (
    <span
      key={left}
      className='absolute size-36 animate-burst opacity-0'
      style={{ left: `${left}%`, top: `${top}%`, animationDuration: `${FIREWORK_EVERY}s`, animationDelay: `${(index * FIREWORK_EVERY) / FIREWORKS.length}s` }}
    >
      {RINGS.map(({ reach, size }, ring) =>
        Array.from({ length: SPARKS }, (_, spark) => (
          <span
            key={`${ring}-${spark}`}
            className={cn('absolute top-1/2 left-1/2 rounded-full', size)}
            style={{
              backgroundColor: SPARK_COLORS[(index + spark + ring) % SPARK_COLORS.length],
              // The inner ring between the sparks of the outer one
              transform: `rotate(${((spark + ring / 2) / SPARKS) * 360}deg) translateY(${reach})`,
            }}
          />
        )),
      )}
    </span>
  ));
}

/** The sun, its rays turning slowly, out of the way in a corner on phones, where the heading fills the sky. Only in the light theme. */
function Sun() {
  return (
    <svg viewBox='-50 -50 100 100' className='absolute top-[4%] right-[4%] w-12 sm:top-[10%] sm:right-[24%] sm:w-20 dark:hidden'>
      <g className='origin-center animate-twirl fill-sun/50 [animation-duration:60s] motion-reduce:animate-none'>
        {Array.from({ length: 12 }, (_, ray) => (
          <path key={ray} d='M-4 -30L0 -46L4 -30Z' transform={`rotate(${ray * 30})`} />
        ))}
      </g>
      <circle r='26' className='fill-sun' />
    </svg>
  );
}

/** A pale full moon with a soft glow and a few craters. */
function Moon() {
  return (
    <div className='absolute top-[4%] right-[4%] size-10 rounded-full bg-[#fff6d6] shadow-[0_0_2rem_0.5rem_rgb(255_246_214/0.45)] sm:top-[8%] sm:right-[24%] sm:size-16'>
      <span className='absolute top-[22%] left-[26%] size-3 rounded-full bg-[#efe2b8]' />
      <span className='absolute top-[52%] left-[56%] size-4 rounded-full bg-[#efe2b8]' />
      <span className='absolute top-[62%] left-[24%] size-2 rounded-full bg-[#efe2b8]' />
    </div>
  );
}

const RAINBOW = ['#ff5c5c', '#ff9f43', '#ffd93d', '#6bcb77', '#4d96ff', '#9b5de5'];
/** How wide each band is, in the rainbow's own units. */
const BAND = 14;

/** A rainbow arching over the hills on the right, away from the heading, and soft, for text in front of it on smaller screens. */
function Rainbow() {
  return (
    <svg viewBox='-300 -300 600 300' className='absolute bottom-[12%] left-[70%] w-[90%] -translate-x-1/2 opacity-40 dark:opacity-25'>
      {RAINBOW.map((color, index) => (
        <circle key={color} r={260 - index * BAND} fill='none' stroke={color} strokeWidth={BAND} />
      ))}
    </svg>
  );
}

const FAR: Partial<Record<ThemeName, () => React.ReactNode>> = {
  summer: Sun,
  halloween: Moon,
  pride: Rainbow,
};

const MOVING: Partial<Record<ThemeName, () => React.ReactNode>> = {
  spring: Petals,
  summer: () => <Flying count={2} highest={8} lowest={22} slowest={40} fastest={30} render={() => <Gull />} />,
  autumn: Leaves,
  winter: Snow,
  halloween: () => <Flying count={4} highest={6} lowest={34} slowest={26} fastest={16} render={() => <Bat />} />,
  christmas: Snow,
  newYear: () => (
    <>
      <Fireworks />
      <Confetti />
    </>
  ),
  valentines: Hearts,
  easter: () => (
    <Flying
      count={3}
      highest={30}
      lowest={60}
      slowest={30}
      fastest={20}
      render={(index) => <Butterfly color={BUTTERFLY_COLORS[index % BUTTERFLY_COLORS.length]!} />}
    />
  ),
  birthday: Confetti,
};

/** What's far away in the sky, behind the clouds. */
export function SeasonFar({ className }: { className?: string }) {
  const Far = FAR[useSeason()];
  return Far ? (
    <div className={cn('absolute inset-0', className)}>
      <Far />
    </div>
  ) : null;
}

/** What's on its way through the sky, behind the hills. Still for those who'd rather have less motion, so left out for them. */
export function SeasonMoving() {
  const Moving = MOVING[useSeason()];
  return Moving ? (
    <div className='[container-type:size] absolute inset-0 overflow-hidden motion-reduce:hidden'>
      <Moving />
    </div>
  ) : null;
}
