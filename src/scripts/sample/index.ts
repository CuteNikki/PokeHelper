import { PERIODS } from 'api/leaderboard';
import { findServers } from 'api/publicServers';
import type {
  GlobalBoard,
  GlobalLeaderboardAnswer,
  GlobalLevelingAnswer,
  HomeAnswer,
  InsightsRange,
  PublicCountingAnswer,
  PublicInsightsAnswer,
  PublicLeaderboardAnswer,
  PublicPerson,
  PublicServer,
  PublicUsageAnswer,
  PublicViewer,
  PublicServerSummary,
} from 'api/types';

import { asLeaderboardAddress } from 'utility/leaderboardAddress';
import { getLevelFromXP, getXPForLevel } from 'utility/leveling/xp';
import { clampPage, pageOfPosition } from 'utility/pagination';

/**
 * Stands in for the bot's API with a busy bot's made-up servers and people, to see the website the way it is with many of them. Only for what
 * everyone can see: the home page's numbers and the leaderboards. Everything else goes on to the bot that's really running.
 *
 * `bun run sample`, and BOT_API_URL=http://localhost:8082 in dashboard/.env.local.
 */

const PORT = Number(process.env.SAMPLE_PORT ?? 8082);
const BOT = process.env.SAMPLE_BOT ?? 'http://localhost:8081';
const PAGE_SIZE = 25;
const DAY = 24 * 60 * 60 * 1000;

/** The same number between 0 and 1 for the same thing every time, so pages don't change between visits. */
const chance = (...of: (string | number)[]) => Number(Bun.hash(of.join('|')) % 10_000n) / 10_000;
const pick = <T>(list: readonly T[], ...of: (string | number)[]) => list[Math.floor(chance(...of) * list.length)]!;

const PLACES = [
  'Azure Bay', 'Berry Forest', 'Cinder Peak', 'Dewdrop Lake', 'Ember Valley', 'Frostfall', 'Glimmer Cave', 'Honey Meadow', 'Ivory Coast', 'Juniper Route',
  'Lantern Town', 'Moonlit Harbor', 'Nimbus Hill', 'Opal Ruins', 'Pebble Beach', 'Quartz Canyon', 'Rainy Route', 'Sunny Shore', 'Thunder Plains', 'Violet Woods',
  'Willow Creek', 'Shiny', 'Starter', 'Evolution', 'Legendary',
]; // prettier-ignore
const KINDS = ['Trainers', 'Café', 'Raid Club', 'Lounge', 'League', 'Collectors', 'Academy', 'Daycare', 'Trading Post', 'Hangout'];
/** Ones real names look like too: long, short, in another language or with an emoji. */
const ODD_NAMES = [
  'The Official Community of Everyone Who Still Plays on Their Old Handheld',
  'Pokémon Sammler & Tauschbörse Deutschland',
  'GG',
  '✨ sparkle squad ✨',
  'ポケモン広場',
];

const FIRST = [
  'Misty',
  'Luna',
  'Rowan',
  'Pixel',
  'Ember',
  'Nova',
  'Mochi',
  'Finn',
  'Sora',
  'Juno',
  'Kiwi',
  'Ash',
  'Berry',
  'Comet',
  'Hazel',
  'Milo',
  'Yuki',
  'Robin',
  'Skye',
  'Toast',
];
const LAST = ['', '', '', 'Fan', 'Wolf', 'Trainer', '_x', 'Fox', '99', 'Cat', 'The Great', 'on a Break', 'Star', '2004', 'Moon'];

const COLORS = ['#3b4cca', '#e3536b', '#2f9e6e', '#e08b2d', '#8a5cd6', '#2d9cc4', '#c9508f', '#5b6b8c'];
const svg = (content: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content}</svg>`)}`;

/** A server's picture: a ball, hills or a star in two colors. About one in five has none. */
function iconOf(seed: string) {
  if (chance(seed, 'none') < 0.2) return null;
  const back = pick(COLORS, seed, 'back');
  const shape = pick(
    [
      '<circle cx="32" cy="32" r="18" fill="#fff"/><path d="M14 32h36" stroke="#0003" stroke-width="5"/><circle cx="32" cy="32" r="6" fill="#fff" stroke="#0003" stroke-width="4"/>',
      '<circle cx="46" cy="18" r="7" fill="#ffcb05"/><path d="M0 46 20 24l14 15 10-9 20 20v14H0z" fill="#fffc"/>',
      '<path d="m32 12 6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1z" fill="#fff"/>',
    ],
    seed,
    'shape',
  );
  return svg(`<rect width="64" height="64" fill="${back}"/>${shape}`);
}

const avatarOf = (seed: string) =>
  svg(
    `<rect width="64" height="64" fill="${pick(COLORS, seed, 'avatar')}"/><circle cx="32" cy="36" r="19" fill="#fffd"/><circle cx="25" cy="34" r="3"/><circle cx="39" cy="34" r="3"/><path d="M27 42q5 4 10 0" fill="none" stroke="#000" stroke-width="2.5"/>`,
  );

/** Someone made up. A few hid themselves or left, like on a real server. */
function personOf(seed: string): PublicPerson {
  const kind = chance(seed, 'kind');
  if (kind < 0.03) return 'hidden';
  if (kind < 0.06) return 'left';
  return { name: `${pick(FIRST, seed, 'first')} ${pick(LAST, seed, 'last')}`.trim(), avatar: avatarOf(seed) };
}

/** Falls with the rank, fast at first and then slower, like real leaderboards do. */
const falling = (top: number, rank: number, total: number) => Math.max(1, Math.round((top * (1 - (rank - 1) / (total + 1))) / (1 + (rank - 1) * 0.06)));

const NAMES = [...ODD_NAMES, ...KINDS.flatMap((kind) => PLACES.map((place) => `${place} ${kind}`))];

interface Sample extends PublicServer {
  chatters: number;
  counters: number;
  highest: number;
  lives: number | null;
}

/** Every one of them shows leveling, counting or both. */
const SERVERS: Sample[] = NAMES.map((name, index) => {
  const members = Math.round(90 + 180_000 * chance(name, 'members') ** 5);
  const boards = chance(name, 'boards');
  return {
    id: String(900_000_000_000_000_000n + BigInt(index)),
    name,
    icon: iconOf(name),
    members,
    // Not every server picks one
    address: index % 2 === 0 ? asLeaderboardAddress(name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')) : null,
    boards: [...(boards < 0.85 ? ['leveling' as const] : []), ...(boards > 0.25 ? ['counting' as const] : [])],
    chatters: Math.max(4, Math.round(members * (0.05 + 0.25 * chance(name, 'chatters')))),
    counters: Math.max(4, Math.round(members * 0.04)),
    highest: Math.round(40 + 60_000 * chance(name, 'highest') ** 4),
    lives: pick([null, 1, 3, 3, 5], name, 'lives'),
  };
});

const summary = ({ id, name, icon, members, address }: Sample): PublicServerSummary => ({ id, name, icon, members, address });
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const PUBLIC_MEMBERS = total(SERVERS.map(({ members }) => members));

const USAGE: PublicUsageAnswer = {
  total: { commands: 3_184_920, interactions: 9_702_514 },
  since: Date.now() - 400 * DAY,
};

const home = (): HomeAnswer => ({
  // More than have a leaderboard on the website
  servers: 1284,
  members: PUBLIC_MEMBERS + 640_000,
  usage: USAGE,
  showcase: SERVERS.toSorted((a, b) => b.members - a.members)
    .slice(0, 8)
    .map(({ name, icon, members }) => ({ name, icon, members })),
});

/** One page of something with this many places. */
function pageOf(query: URLSearchParams, places: number) {
  const { page, pages } = clampPage(Number(query.get('page') ?? 1) - 1, places, PAGE_SIZE);
  const from = page * PAGE_SIZE;
  return { page: page + 1, pages, from, ranks: Array.from({ length: Math.min(PAGE_SIZE, places - from) }, (_, index) => from + index + 1) };
}

/** Whoever is logged in is somewhere in the middle, so finding them takes a few pages. */
function viewerOf(isLoggedIn: boolean, places: number): PublicViewer {
  if (!isLoggedIn) return null;
  const rank = Math.min(137, places);
  return { rank, page: pageOfPosition(rank, PAGE_SIZE), isHidden: false };
}

const accuracyOf = (seed: string) => Math.round(80 + 20 * chance(seed, 'accuracy'));
const SHARE = { allTime: 1, monthly: 0.08, weekly: 0.02 };
const RESET = { allTime: null, monthly: 9 * DAY, weekly: 3 * DAY };
/** The rounds every server has, the shortest first, and how much of the all-time leaderboard is on each. */
const ROUNDS = [
  { id: 'three-days', key: 'three-days', name: null, every: 3, unit: 'days', places: 0.1, share: 0.01, left: DAY },
  { id: 'weekly', key: 'weekly', name: null, every: 1, unit: 'weeks', places: 0.15, share: SHARE.weekly, left: RESET.weekly },
  { id: 'monthly', key: 'monthly', name: null, every: 1, unit: 'months', places: 0.4, share: SHARE.monthly, left: RESET.monthly },
] as const;

const periodOf = (query: URLSearchParams) => PERIODS.find((entry) => entry === query.get('period')) ?? 'allTime';
const resetOf = (period: keyof typeof RESET) => (RESET[period] === null ? null : Date.now() + RESET[period]);

function serverLeveling(server: Sample, query: URLSearchParams, isLoggedIn: boolean): PublicLeaderboardAnswer {
  const round = ROUNDS.find(({ key }) => key === query.get('period'));
  const places = Math.max(4, Math.round(server.chatters * (round?.places ?? 1)));
  const { page, pages, ranks } = pageOf(query, places);
  const top = (150_000 + 1_500_000 * chance(server.name, 'xp')) * (round?.share ?? 1);
  return {
    server: summary(server),
    boards: server.boards,
    rounds: ROUNDS.map(({ id, key, name, every, unit }) => ({ id, key, name, every, unit })),
    round: round?.id ?? null,
    page,
    pages,
    total: places,
    resetsAt: round ? Date.now() + round.left : null,
    viewer: viewerOf(isLoggedIn, places),
    entries: ranks.map((rank) => {
      const xp = falling(top, rank, places);
      const level = getLevelFromXP(xp);
      const start = getXPForLevel(level);
      return { rank, xp, level, progress: (xp - start) / (getXPForLevel(level + 1) - start), person: personOf(`${server.id}-${rank}`) };
    }),
  };
}

const BY_HIGHEST = SERVERS.filter(({ boards }) => boards.includes('counting')).sort((a, b) => b.highest - a.highest);
const countedOn = (server: Sample) => Math.round(server.highest * (2 + 6 * chance(server.name, 'runs')));
const currentOn = (server: Sample) => Math.round(server.highest * chance(server.name, 'current'));

function serverCounting(server: Sample, query: URLSearchParams, isLoggedIn: boolean): PublicCountingAnswer {
  const { page, pages, ranks } = pageOf(query, server.counters);
  return {
    server: summary(server),
    boards: server.boards,
    page,
    pages,
    total: server.counters,
    game: {
      current: currentOn(server),
      highest: server.highest,
      highestAt: Date.now() - Math.round(chance(server.name, 'when') * 200) * DAY,
      counted: countedOn(server),
      runs: Math.round(chance(server.name, 'runs') * 40),
      lives: server.lives === null ? null : { left: Math.max(1, server.lives - 1), max: server.lives },
      globalRank: BY_HIGHEST.indexOf(server) + 1,
    },
    viewer: viewerOf(isLoggedIn, server.counters),
    entries: ranks.map((rank) => {
      const seed = `${server.id}-counting-${rank}`;
      return { rank, counted: falling(countedOn(server) / 5, rank, server.counters), accuracy: accuracyOf(seed), person: personOf(seed) };
    }),
  };
}

function globalCounting(query: URLSearchParams, isLoggedIn: boolean): GlobalLeaderboardAnswer {
  const board = (['current', 'counted', 'members'] satisfies GlobalBoard[]).find((entry) => entry === query.get('board')) ?? 'highest';
  if (board === 'members') {
    const places = total(BY_HIGHEST.map(({ counters }) => counters));
    const { page, pages, ranks } = pageOf(query, places);
    const viewer = viewerOf(isLoggedIn, places);
    const members = ranks.map((rank) => {
      const seed = `counting-${rank}`;
      return { rank, counted: falling(48_000, rank, places), accuracy: accuracyOf(seed), isViewer: rank === viewer?.rank, person: personOf(seed) };
    });
    return { board, page, pages, total: places, servers: [], members };
  }
  const value = { highest: ({ highest }: Sample) => highest, current: currentOn, counted: countedOn }[board];
  const ranked = BY_HIGHEST.toSorted((a, b) => value(b) - value(a));
  const { page, pages, from } = pageOf(query, ranked.length);
  const servers = ranked.slice(from, from + PAGE_SIZE).map((server, index) => ({
    rank: from + index + 1,
    value: value(server),
    at: board === 'counted' ? null : Date.now() - Math.round(chance(server.name, 'when') * 200) * DAY,
    lives: server.lives,
    server: summary(server),
  }));
  return { board, page, pages, total: ranked.length, servers, members: [] };
}

const WITH_LEVELING = SERVERS.filter(({ boards }) => boards.includes('leveling')).sort((a, b) => b.chatters - a.chatters);

function globalLeveling(query: URLSearchParams, isLoggedIn: boolean): GlobalLevelingAnswer {
  const period = periodOf(query);
  const resetsAt = resetOf(period);
  if (query.get('board') === 'members') {
    const places = total(WITH_LEVELING.map(({ chatters }) => chatters));
    const { page, pages, ranks } = pageOf(query, places);
    const viewer = viewerOf(isLoggedIn, places);
    const members = ranks.map((rank) => ({
      rank,
      xp: falling(4_200_000 * SHARE[period], rank, places),
      servers: 1 + Math.floor(4 * chance('servers', rank)),
      isViewer: rank === viewer?.rank,
      person: personOf(`leveling-${rank}`),
    }));
    return { board: 'members', period, resetsAt, page, pages, total: places, servers: [], members };
  }
  const { page, pages, from } = pageOf(query, WITH_LEVELING.length);
  const servers = WITH_LEVELING.slice(from, from + PAGE_SIZE).map((server, index) => ({
    rank: from + index + 1,
    xp: Math.round(server.chatters * 2400 * SHARE[period]),
    people: server.chatters,
    server: summary(server),
  }));
  return { board: 'servers', period, resetsAt, page, pages, total: WITH_LEVELING.length, servers, members: [] };
}

const HOUR = DAY / 24;
const RANGES: InsightsRange[] = ['day', 'week', 'month', 'quarter', 'year'];
const STRETCHES: Record<InsightsRange, { stretch: 'hour' | 'day'; count: number }> = {
  day: { stretch: 'hour', count: 24 },
  week: { stretch: 'hour', count: 7 * 24 },
  month: { stretch: 'day', count: 30 },
  quarter: { stretch: 'day', count: 90 },
  year: { stretch: 'day', count: 365 },
};
const share = (names: string[], all: number) => names.map((name, index) => ({ name, count: Math.round((all * 0.28) / (1 + index * 0.6)) }));

/** Busier in the evening and on weekends, and a bit more every day. */
function usedIn(start: number, stretch: 'hour' | 'day') {
  const date = new Date(start);
  const growth = 1 / (1 + Math.max(0, Date.now() - start) / (200 * DAY));
  const weekend = [0, 6].includes(date.getUTCDay()) ? 1.35 : 1;
  const evening = stretch === 'day' ? 24 : 1 + 0.75 * Math.cos(((date.getUTCHours() - 19) / 24) * 2 * Math.PI);
  return 540 * growth * weekend * evening * (0.88 + 0.24 * chance('used', start));
}

function insights(query: URLSearchParams): PublicInsightsAnswer {
  const range = RANGES.find((entry) => entry === query.get('range')) ?? 'week';
  const { stretch, count } = STRETCHES[range];
  const length = stretch === 'hour' ? HOUR : DAY;
  const now = Date.now();
  const until = Math.floor(now / length) * length + length;
  const from = (start: number) =>
    Array.from({ length: count }, (_, index) => {
      const at = start + index * length;
      // The one going on now isn't over yet
      const used = usedIn(at, stretch) * Math.min(1, (now - at) / length);
      return { start: at, commands: Math.round(used), components: Math.round(used * (1.6 + 0.3 * chance('buttons', at))) };
    });
  const sum = (stretches: { commands: number; components: number }[]) => ({
    commands: total(stretches.map(({ commands }) => commands)),
    components: total(stretches.map(({ components }) => components)),
  });
  const stretches = from(until - count * length);
  const totals = sum(stretches);
  return {
    range,
    ranges: RANGES,
    stretch,
    stretches,
    totals,
    previous: sum(from(until - 2 * count * length)),
    since: USAGE.since,
    now,
    commands: share(
      ['pokedex', 'guess', 'rank', 'leaderboard', 'giveaway start', 'friendcode show', 'reminder create', 'welcome-config', 'warn', 'tag'],
      totals.commands,
    ),
    features: share(
      ['pokemon', 'role-menus', 'giveaways', 'tickets', 'leveling', 'suggestions', 'settings', 'reminders', 'welcome', 'actions'],
      totals.components,
    ),
    allTime: { commands: USAGE.total.commands, components: USAGE.total.interactions - USAGE.total.commands },
  };
}

/** The made-up answer to a request, or nothing if it's for the real bot. */
function answer({ pathname, searchParams }: URL, isLoggedIn: boolean) {
  if (pathname === '/status/home') return home();
  if (pathname === '/status/insights') return insights(searchParams);
  const [root, name, board] = pathname.slice(1).split('/');
  if (root !== 'leaderboards') return;
  if (name === 'servers') {
    const servers = SERVERS.map((server): PublicServer => ({ ...summary(server), boards: server.boards }));
    return findServers(servers, searchParams.get('search') ?? '');
  }
  if (name === 'counting') return globalCounting(searchParams, isLoggedIn);
  if (name === 'leveling') return globalLeveling(searchParams, isLoggedIn);
  const server = SERVERS.find(({ id, address }) => id === name || address === name);
  if (board === 'leveling' && server?.boards.includes('leveling')) return serverLeveling(server, searchParams, isLoggedIn);
  if (board === 'counting' && server?.boards.includes('counting')) return serverCounting(server, searchParams, isLoggedIn);
}

// Only on this computer, as it doesn't ask for the secret itself
Bun.serve({
  hostname: '127.0.0.1',
  port: PORT,
  async fetch(request) {
    const url = new URL(request.url);
    const sample = request.method === 'GET' ? answer(url, request.headers.has('X-User-Id')) : undefined;
    if (sample) return Response.json(sample);
    // The status has the number of servers too, next to what's real
    const response = await fetch(new Request(`${BOT}${url.pathname}${url.search}`, request)).catch(() => null);
    if (!response) return Response.json({ error: 'unavailable' }, { status: 503 });
    if (url.pathname === '/status' && response.ok) return Response.json({ ...((await response.json()) as object), servers: home().servers });
    return response;
  },
});
console.log(`Made-up servers on http://localhost:${PORT}, everything else from ${BOT}`);
