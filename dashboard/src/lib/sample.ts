import { defaultSettings, EXAMPLES, type ServerSettings } from '@/lib/message';

/** Made-up servers, as the prototype isn't connected to the bot yet. */

export interface Channel {
  id: string;
  name: string;
  /** Whether the bot may post there. */
  postable: boolean;
}

export interface Role {
  id: string;
  name: string;
}

export interface Server {
  id: string;
  name: string;
  members: number;
  /** The color of its icon here, as a hue. */
  hue: number;
  icon: string | null;
  banner: string | null;
  channels: Channel[];
  roles: Role[];
}

/** The moment the samples are made for, so the server and the browser draw the same dates. */
export const SAMPLE_NOW = Date.UTC(2026, 11, 15, 12);

const svg = (content: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${content}</svg>`)}`;

const iconPicture = (letter: string, hue: number) =>
  svg(
    `<rect width="128" height="128" fill="hsl(${hue} 55% 45%)"/><text x="64" y="64" dy=".36em" text-anchor="middle" font-family="sans-serif" font-size="64" font-weight="600" fill="#fff">${letter}</text>`,
    128,
    128,
  );
const bannerPicture = (hue: number) =>
  svg(
    `<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="hsl(${hue} 60% 62%)"/><stop offset="1" stop-color="hsl(${hue + 50} 60% 42%)"/></linearGradient></defs><rect width="1000" height="340" fill="url(#g)"/><circle cx="820" cy="80" r="180" fill="#fff" opacity=".12"/><circle cx="160" cy="320" r="220" fill="#fff" opacity=".1"/>`,
    1000,
    340,
  );

/** The member the messages are shown for. */
export const MEMBER = {
  id: '100000000000000001',
  name: 'Red',
  username: 'red',
  avatar: iconPicture('R', 350),
  createdAt: Date.UTC(2019, 1, 27),
  joinedAt: Date.UTC(2026, 7, 2),
};

const channels: Channel[] = [
  { id: '1', name: 'welcome', postable: true },
  { id: '2', name: 'rules', postable: true },
  { id: '3', name: 'general', postable: true },
  { id: '4', name: 'trades', postable: true },
  { id: '5', name: 'staff', postable: false },
];
const roles: Role[] = [
  { id: '11', name: 'Trainer' },
  { id: '12', name: 'Raids' },
  { id: '13', name: 'Trades' },
];

const server = (id: string, name: string, members: number, hue: number, banner: boolean): Server => ({
  id,
  name,
  members,
  hue,
  icon: iconPicture(name[0], hue),
  banner: banner ? bannerPicture(hue) : null,
  channels,
  roles,
});

/** The servers someone manages that have the bot. */
export const SERVERS: Server[] = [
  server('kanto', 'Kanto Trainers', 1284, 8, true),
  server('eevee', 'Eevee Fan Club', 312, 32, true),
  server('raids', 'Raid Hour Community', 8460, 265, false),
  server('cards', 'Card Collectors', 97, 160, false),
  server('league', 'The Elite Four and Friends', 24, 210, true),
];
/** The ones they manage without it. */
export const OTHER_SERVERS = [
  { id: 'study', name: 'Study Group', hue: 190 },
  { id: 'chess', name: 'Chess Evenings', hue: 90 },
];

export const findServer = (id: string) => SERVERS.find((entry) => entry.id === id);

export const SAMPLE_SETTINGS: Record<string, ServerSettings> = {
  kanto: { welcome: defaultSettings('welcome', { channelId: '1' }), leave: defaultSettings('leave', { channelId: '1' }) },
  eevee: {
    welcome: defaultSettings('welcome', { channelId: '3', content: EXAMPLES.welcome[2].content }),
    leave: defaultSettings('leave', { enabled: false }),
  },
  raids: { welcome: defaultSettings('welcome', { channelId: '3', content: EXAMPLES.welcome[1].content }), leave: defaultSettings('leave', { enabled: false }) },
  cards: { welcome: defaultSettings('welcome'), leave: defaultSettings('leave') },
  league: { welcome: defaultSettings('welcome', { channelId: '1' }), leave: defaultSettings('leave', { channelId: '1' }) },
};
