import 'server-only';

import type { ThemeName } from 'bot/api';
import * as lucide from 'lucide';
import type { IconNode } from 'lucide';
import type { LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';

import { PICTURE_SIZE as SIZE, SITE_NAME } from '@/lib/metadata';
import { currentSeason } from '@/lib/season';
import { BODY, HEADING, ownPicture } from '@/share/render';
import { COLORS, sceneOf } from '@/share/scene';

/** What the pictures of shared links are made of. They're drawn by Satori, which has no stylesheet and no grid, only flex boxes. */

const MARGIN = 64;
const TOP = 52;
export const BOTTOM = 40;
/** The room between the margins. */
export const INNER_WIDTH = SIZE.width - 2 * MARGIN;

/**
 * Text sizes. Chat apps show the pictures at about a third of their size, so anything smaller than the smallest couldn't be read.
 */
export const TEXT = { small: 26, body: 30, lead: 34, name: 36, compact: 44, value: 52, title: 68, huge: 104 };

export const heading = (size: number, weight: 800 | 900 = 900): CSSProperties => ({
  fontFamily: HEADING,
  fontWeight: weight,
  fontSize: size,
  lineHeight: 1.15,
  letterSpacing: weight === 900 ? '-0.02em' : 0,
});

/** Cut off with dots where it's too long for its place. */
export const ONE_LINE: CSSProperties = { display: 'block', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' };
/** The same after some lines. */
export const clamp = (lines: number): CSSProperties => ({ display: 'block', lineClamp: lines });

/** For what's less important. Darker than on the site, as it's also on the sky and shown a lot smaller. */
export const MUTED: CSSProperties = { color: 'oklch(0.32 0.04 272)' };

export const CARD: CSSProperties = {
  display: 'flex',
  boxSizing: 'border-box',
  backgroundColor: COLORS.background,
  border: `2px solid ${COLORS.border}`,
  borderRadius: 32,
  boxShadow: '0 16px 48px rgba(53, 73, 195, 0.1)',
};

export function Row({ style, children }: { style?: CSSProperties; children: React.ReactNode }) {
  return <div style={{ display: 'flex', ...style }}>{children}</div>;
}

export function Column({ style, children }: { style?: CSSProperties; children: React.ReactNode }) {
  return <div style={{ display: 'flex', flexDirection: 'column', ...style }}>{children}</div>;
}

/** One of the icons the site has from lucide-react, whose components only React itself can draw. */
export function Icon({ icon, size, color = COLORS.primary }: { icon: LucideIcon; size: number; color?: string }) {
  const node = (lucide as unknown as Record<string, IconNode | undefined>)[icon.displayName ?? ''] ?? [];
  return (
    <svg width={size} height={size} viewBox='0 0 24 24' fill='none' stroke={color} strokeWidth={2} strokeLinecap='round' strokeLinejoin='round'>
      {node.map(([Tag, attributes], index) => (
        <Tag key={index} {...attributes} />
      ))}
    </svg>
  );
}

/** The puffs of a cloud and its flat base, like in the site's landscape. */
const PUFFS = [
  [-4, 4, 22],
  [22, -12, 28],
  [50, -6, 25],
  [74, 6, 18],
  [34, 8, 24],
];
const CLOUDS = [
  { left: 640, top: 34, width: 150, opacity: 0.8 },
  { left: 1010, top: 150, width: 110, opacity: 0.6 },
  { left: 330, top: 190, width: 90, opacity: 0.5 },
];

const MASCOT = { width: 600, height: 780 };

/** Titles with more letters get smaller, as the bot's name is next to them. */
const titleSize = ({ length }: string) => (length > 22 ? TEXT.compact : length > 18 ? TEXT.value : TEXT.title);

/** Where the mascot stands: how wide it is, and where its left edge and the top of the picture of it are. */
export interface MascotPlace {
  width: number;
  left: number;
  top: number;
}

/** What every picture is drawn on: the site's landscape in the season it wears, the bot's name, and maybe the mascot behind what's in front. */
export async function frame({
  title,
  about,
  icon,
  note,
  mascot,
  children,
}: {
  title?: string;
  about?: React.ReactNode;
  /** Before the title. */
  icon?: React.ReactNode;
  /** Under the bot's name. */
  note?: string;
  mascot?: MascotPlace;
  children?: React.ReactNode;
}) {
  const season: ThemeName = await currentSeason();
  const scene = sceneOf(season);
  const [logo, figure] = await Promise.all([ownPicture(`seasons/${season}.png`), mascot && ownPicture(`mascots/${season}.png`)]);
  const ridge: CSSProperties = { position: 'absolute', left: 0, bottom: 0 };
  return (
    <div
      style={{
        ...SIZE,
        display: 'flex',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: BODY,
        fontWeight: 500,
        fontSize: TEXT.body,
        lineHeight: 1.35,
        color: COLORS.foreground,
        backgroundImage: `linear-gradient(to bottom, ${scene.dawn}, ${COLORS.background})`,
      }}
    >
      {CLOUDS.map(({ left, top, width, opacity }) => (
        <svg key={left} width={width} height={(width * 78) / 124} viewBox='-28 -42 124 78' style={{ position: 'absolute', left, top, opacity }}>
          {PUFFS.map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} fill={scene.cloud} />
          ))}
          <rect x='-22' y='2' width='116' height='22' rx='11' fill={scene.cloud} />
        </svg>
      ))}
      <svg width={SIZE.width} height={240} viewBox='0 0 1440 300' preserveAspectRatio='none' style={ridge}>
        <path d='M0 110C160 60 280 40 430 90S700 190 880 130S1180 10 1440 80V300H0Z' fill={scene['ridge-far']} />
      </svg>
      {figure && mascot && (
        // eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not put on a page
        <img
          src={figure}
          alt=''
          width={mascot.width}
          height={(mascot.width * MASCOT.height) / MASCOT.width}
          style={{ position: 'absolute', left: mascot.left, top: mascot.top }}
        />
      )}
      <svg width={SIZE.width} height={150} viewBox='0 0 1440 300' preserveAspectRatio='none' style={ridge}>
        <path d='M0 90C220 170 420 150 640 90S1080 30 1440 140V300H0Z' fill={scene['ridge-near']} />
      </svg>
      {/* Placed like the landscape, or else that would be in front of it */}
      <Column style={{ position: 'absolute', left: MARGIN, top: TOP, width: INNER_WIDTH, height: SIZE.height - TOP - BOTTOM }}>
        <Row style={{ alignItems: 'center' }}>
          {icon}
          <Column style={{ flex: 1, marginLeft: icon ? 24 : 0 }}>
            {title && <div style={{ ...heading(titleSize(title)), ...ONE_LINE, maxWidth: icon ? 620 : 770 }}>{title}</div>}
            {about && <div style={{ ...MUTED, ...ONE_LINE, fontSize: TEXT.lead, marginTop: 6 }}>{about}</div>}
          </Column>
        </Row>
        <Column style={{ position: 'absolute', top: 0, right: 0, alignItems: 'flex-end' }}>
          <Row style={{ alignItems: 'center' }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the same */}
            <img src={logo} alt='' width={56} height={56} />
            <div style={{ ...heading(TEXT.lead), marginLeft: 14 }}>{SITE_NAME}</div>
          </Row>
          {note && <div style={{ ...MUTED, fontSize: TEXT.small, marginTop: 10 }}>{note}</div>}
        </Column>
        {children}
      </Column>
    </div>
  );
}

/** Names of things next to each other, over as many lines as they need. */
export function Chips({ chips, size = TEXT.small, style }: { chips: { label: string; icon?: LucideIcon }[]; size?: number; style?: CSSProperties }) {
  return (
    <Row style={{ flexWrap: 'wrap', gap: 12, ...style }}>
      {chips.map(({ label, icon }) => (
        <Row key={label} style={{ ...CARD, boxShadow: 'none', borderRadius: 18, alignItems: 'center', padding: '8px 20px' }}>
          {icon && <Icon icon={icon} size={size} />}
          <div style={{ ...heading(size, 800), marginLeft: icon ? 12 : 0 }}>{label}</div>
        </Row>
      ))}
    </Row>
  );
}

/** Someone's picture or a server's icon, already loaded, or else their initials. */
export function Portrait({
  picture,
  initials,
  size,
  square,
  ring,
}: {
  picture: string | null;
  initials: string;
  size: number;
  square: boolean;
  ring?: string;
}) {
  const style: CSSProperties = {
    flexShrink: 0,
    borderRadius: square ? size / 4 : size / 2,
    ...(ring && { border: `${Math.round(size / 18)}px solid ${ring}` }),
  };
  // eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not put on a page
  if (picture) return <img src={picture} alt='' width={size} height={size} style={{ ...style, backgroundColor: COLORS.background }} />;
  return (
    <div
      style={{
        ...style,
        ...heading(size * 0.42, 800),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        color: COLORS['primary-foreground'],
        backgroundColor: COLORS.primary,
      }}
    >
      {initials}
    </div>
  );
}
