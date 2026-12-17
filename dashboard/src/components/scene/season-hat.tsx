'use client';

import type { ThemeName } from 'bot/api';
import { useId } from 'react';

import { useSeason } from '@/components/season';

/**
 * What the mascot wears in the season, like on the bot's profile picture: the same shapes as in art/themes, in the mascot's coordinates,
 * where the top of its head is at y -175 and its eyes at y -95.
 */

const SIDES = [-1, 1];
const DEGREES = 180 / Math.PI;

function SantaHat() {
  return (
    <g transform='translate(0 -162)'>
      <path d='M-78 0Q-60 -110 30 -112Q95 -105 105 -55Q70 -80 78 0Z' fill='#d63c4a' />
      <rect x='-90' y='-16' width='180' height='34' rx='17' fill='#fff' />
      <circle cx='105' cy='-50' r='20' fill='#fff' />
    </g>
  );
}

function WitchHat() {
  return (
    <g transform={`translate(0 -168) rotate(${-0.12 * DEGREES})`}>
      <ellipse rx='100' ry='20' fill='#1f1238' />
      <path d='M-55 -4Q-30 -75 10 -122Q30 -98 66 -104Q40 -66 55 -4Z' fill='#33205a' />
      <path d='M-53 -12L53 -12L51 -32L-48 -32Z' fill='#ff8c1a' />
    </g>
  );
}

/** Stripes across the cone, every this many units. */
const STRIPE_GAP = 34;
const STRIPES = Array.from({ length: 4 }, (_, index) => -110 + index * STRIPE_GAP);
const CONE = 'M-48 0L0 -120L48 0Q0 14 -48 0Z';

function PartyHat({ colors: [cone, stripe, pompom] }: { colors: [string, string, string] }) {
  const id = useId();
  return (
    <g transform={`translate(0 -160) rotate(${0.08 * DEGREES})`}>
      <clipPath id={id}>
        <path d={CONE} />
      </clipPath>
      <path d={CONE} fill={cone} />
      <g clipPath={`url(#${id})`} fill={stripe}>
        {STRIPES.map((y) => (
          <path key={y} d={`M-60 ${y + 20}L60 ${y}L60 ${y + 14}L-60 ${y + 34}Z`} />
        ))}
      </g>
      <circle cy='-122' r='16' fill={pompom} />
    </g>
  );
}

const CROWN = ['#ff8fab', '#ffffff', '#ffd23f', '#ffffff', '#ff8fab'];
const PETALS = 5;

function Flower({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g>
      {Array.from({ length: PETALS }, (_, index) => {
        const angle = (index / PETALS) * Math.PI * 2 - Math.PI / 2;
        return <circle key={index} cx={x + Math.cos(angle) * r} cy={y + Math.sin(angle) * r} r={r * 0.75} fill={color} />;
      })}
      <circle cx={x} cy={y} r={r * 0.6} fill='#ffb703' />
    </g>
  );
}

function FlowerCrown() {
  return CROWN.map((color, index) => {
    const x = -76 + index * 38;
    // Following the curve of its head
    const y = -150 - (1 - (x / 90) ** 2) * 22;
    return <Flower key={index} x={x} y={y} r={11} color={color} />;
  });
}

function Leaf() {
  const size = 26;
  return (
    <g transform={`translate(30 -176) rotate(${1.1 * DEGREES})`}>
      <path d={`M0 ${-size}Q${size * 0.8} 0 0 ${size}Q${-size * 0.8} 0 0 ${-size}Z`} fill='#e8590c' />
      <path d={`M0 ${-size * 0.8}V${size * 1.25}`} stroke='rgba(80,30,10,0.55)' strokeWidth={size * 0.08} />
    </g>
  );
}

function Earmuffs() {
  return (
    <g>
      <path d='M-78 -152Q0 -198 78 -152' fill='none' stroke='#3fa7a0' strokeWidth='12' />
      {SIDES.map((side) => (
        <g key={side}>
          <circle cx={side * 80} cy='-150' r='26' fill='#ff9fb8' />
          <circle cx={side * 75} cy='-155' r='11' fill='#ffc2d1' />
        </g>
      ))}
    </g>
  );
}

function Sunglasses() {
  return (
    <g>
      {SIDES.map((side) => (
        <rect key={side} x={side * 42 - 28} y='-112' width='56' height='36' rx='14' fill='#1d1b2f' />
      ))}
      <path d='M-14 -100Q0 -108 14 -100' fill='none' stroke='#1d1b2f' strokeWidth='7' />
      {SIDES.map((side) => (
        <path key={side} d={`M${side * 42 - 14} -102L${side * 42 - 4} -106`} stroke='rgba(255,255,255,0.7)' strokeWidth='5' strokeLinecap='round' />
      ))}
    </g>
  );
}

/** A heart with its middle at x and y, like art/draw.ts draws one. */
export const heartPath = (x: number, y: number, size: number) =>
  `M${x} ${y + size * 0.6}C${x - size * 1.1} ${y - size * 0.1} ${x - size * 0.55} ${y - size * 0.95} ${x} ${y - size * 0.4}` +
  `C${x + size * 0.55} ${y - size * 0.95} ${x + size * 1.1} ${y - size * 0.1} ${x} ${y + size * 0.6}Z`;

function HeartBoppers() {
  return (
    <g fill='none' stroke='#d6336c'>
      <path d='M-80 -150Q0 -200 80 -150' strokeWidth='8' />
      {SIDES.map((side) => (
        <g key={side}>
          <path d={`M${side * 34} -168Q${side * 44} -200 ${side * 40} -226`} strokeWidth='4' />
          <path d={heartPath(side * 40, -236, 22)} fill='#ff4f86' stroke='none' />
        </g>
      ))}
    </g>
  );
}

function Chick() {
  return (
    <g transform='translate(0 -198)'>
      <circle r='32' fill='#ffc27a' />
      <path d='M-6 -30Q0 -46 6 -30Z' fill='#ffc27a' />
      {/* Its wing a shade darker, so it shows */}
      <ellipse cx='-24' cy='6' rx='12' ry='18' transform={`rotate(${0.6 * DEGREES} -24 6)`} fill='#ffa24d' />
      <circle cx='10' cy='-6' r='4.5' fill='#2d1b3d' />
      <path d='M26 0L40 4L26 9Z' fill='#ff8c1a' />
    </g>
  );
}

const HATS: Partial<Record<ThemeName, () => React.ReactNode>> = {
  spring: FlowerCrown,
  autumn: Leaf,
  winter: Earmuffs,
  halloween: WitchHat,
  christmas: SantaHat,
  newYear: () => <PartyHat colors={['#ffd75e', '#ff6fae', '#7ee3ff']} />,
  valentines: HeartBoppers,
  easter: Chick,
  birthday: () => <PartyHat colors={['#ff6fae', '#ffffff', '#ffd23f']} />,
};

/**
 * On the mascot, drawn over it.
 * @param looks Where its face looks, for what's worn on the face, like sunglasses, which move with its eyes.
 */
export function SeasonHat({ looks }: { looks: string }) {
  const season = useSeason();
  if (season === 'summer') {
    return (
      <g className={looks}>
        <Sunglasses />
      </g>
    );
  }
  const Hat = HATS[season];
  return Hat ? <Hat /> : null;
}
