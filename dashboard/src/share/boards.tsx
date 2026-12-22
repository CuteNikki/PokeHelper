import 'server-only';

import type { PublicPerson, ServerSummary } from 'bot/api';
import { getFormatter, getTranslations } from 'next-intl/server';

import { Crown } from '@/components/leaderboard/crown';
import { initialsOf } from '@/components/server-icon';
import type { Locale } from '@/i18n/locales';
import { fetchCounting, fetchGlobalLeaderboard, fetchGlobalLeveling, fetchLeaderboard } from '@/lib/bot';
import { roundPeriodName } from '@/lib/rounds';
import { CARD, Column, frame, heading, MUTED, ONE_LINE, Portrait, Row, TEXT } from '@/share/parts';
import { discordPicture, drawable } from '@/share/render';
import { COLORS } from '@/share/scene';

export type Query = (name: string) => string | null;

type Who = PublicPerson | ServerSummary;
interface Place {
  who: Who;
  value: string;
  detail: string;
}

const PLACES = 3;
/** Each place's color, and how big and high it is. */
const STEPS = [
  { ring: '#fbbf24', badge: '#fbbf24', text: '#451a03', portrait: 156, height: 284 },
  { ring: '#90a1b9', badge: '#cad5e2', text: '#0f172b', portrait: 128, height: 258 },
  { ring: '#cd7f32', badge: '#cd7f32', text: '#451a03', portrait: 128, height: 246 },
];
/** The first one in the middle. */
const ORDER = [1, 0, 2];
const CROWN = 60;

const isServer = (who: Who): who is ServerSummary => typeof who !== 'string' && 'id' in who;
const pictureOf = (who: Who) => (typeof who === 'string' ? null : isServer(who) ? who.icon : who.avatar);

/** The places with what they're called and their pictures, loaded all at once. */
async function load(places: Place[], locale: Locale, size: number) {
  const t = await getTranslations({ locale, namespace: 'leaderboard.person' });
  return Promise.all(
    places.map(async ({ who, value, detail }) => {
      const url = pictureOf(who);
      return {
        name: typeof who === 'string' ? t(who) : drawable(who.name),
        // Nobody's initials for someone who isn't shown
        initials: typeof who === 'string' ? '?' : isServer(who) ? initialsOf(drawable(who.name)) : [...drawable(who.name)][0],
        picture: url ? await discordPicture(url, size * 2) : null,
        square: isServer(who),
        value,
        detail,
      };
    }),
  );
}

/** The first three, like on the page: side by side, with the first one in the middle and higher. With fewer, they stay in order. */
async function Podium(places: Place[], locale: Locale) {
  const shown = await load(places.slice(0, PLACES), locale, STEPS[0].portrait);
  const order = shown.length === PLACES ? ORDER : shown.map((_, index) => index);
  return (
    <Row style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'center', gap: 24 }}>
      {order.map((index) => {
        const { name, initials, picture, square, value, detail } = shown[index];
        const { ring, badge, text, portrait, height } = STEPS[index];
        return (
          <Column key={index} style={{ ...CARD, flexDirection: 'column', alignItems: 'center', width: 341, height, padding: '0 20px' }}>
            <Column style={{ position: 'relative', alignItems: 'center', marginTop: -portrait / 2 }}>
              {index === 0 && (
                <Row style={{ position: 'absolute', top: 8 - CROWN, left: 0, width: '100%', justifyContent: 'center' }}>
                  <Crown width={CROWN} height={CROWN} fill='#fbbf24' stroke='#f59e0b' />
                </Row>
              )}
              <Portrait picture={picture} initials={initials} size={portrait} square={square} ring={ring} />
              <div
                style={{
                  ...heading(TEXT.small),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: -30,
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  color: text,
                  backgroundColor: badge,
                }}
              >
                {index + 1}
              </div>
            </Column>
            <div style={{ ...heading(TEXT.name, 800), ...ONE_LINE, maxWidth: 297, marginTop: 4 }}>{name}</div>
            <div style={{ ...heading(TEXT.value), color: COLORS.primary }}>{value}</div>
            <div style={{ ...MUTED, fontSize: TEXT.small }}>{detail}</div>
          </Column>
        );
      })}
    </Row>
  );
}

async function board({ locale, title, about, server, places }: { locale: Locale; title: string; about: string; server?: ServerSummary; places: Place[] }) {
  const t = await getTranslations({ locale, namespace: 'leaderboard.empty' });
  const empty = places.length === 0;
  return frame({
    title,
    about,
    icon: server && (await serverIcon(server)),
    ...(empty && { mascot: { width: 320, left: 440, top: 290 } }),
    children: empty ? <div style={{ ...heading(TEXT.value), marginTop: 40 }}>{t('title')}</div> : await Podium(places, locale),
  });
}

async function serverIcon(server: ServerSummary) {
  const size = 104;
  return <Portrait picture={server.icon && (await discordPicture(server.icon, size * 2))} initials={initialsOf(drawable(server.name))} size={size} square />;
}

const joined = (...parts: string[]) => parts.join(' · ');

/** Counting across all servers. */
export async function globalCounting(locale: Locale, query: Query) {
  const [t, format, { board: by, servers, members }] = await Promise.all([
    getTranslations({ locale, namespace: 'leaderboard' }),
    getFormatter({ locale }),
    fetchGlobalLeaderboard({ board: query('board'), page: null }, null),
  ]);
  return board({
    locale,
    title: t('global.title'),
    about: t(`global.about.${by}`),
    places: [
      ...servers.map(({ server, value, at, lives }) => ({
        who: server,
        value: format.number(value),
        detail:
          at !== null ? format.dateTime(new Date(at), { dateStyle: 'medium' }) : lives === null ? t('global.noLives') : t('global.lives', { count: lives }),
      })),
      ...members.map(({ person, counted, accuracy }) => ({
        who: person,
        value: format.number(counted),
        detail: t('counting.accuracy', { percent: format.number(accuracy) }),
      })),
    ],
  });
}

/** XP across all servers. */
export async function globalLeveling(locale: Locale, query: Query) {
  const [t, format, { board: by, period, servers, members }] = await Promise.all([
    getTranslations({ locale, namespace: 'leaderboard' }),
    getFormatter({ locale }),
    fetchGlobalLeveling({ board: query('board'), period: query('period'), page: null }, null),
  ]);
  const xpOf = (xp: number) => t('xp', { xp: format.number(xp) });
  return board({
    locale,
    title: t('globalLeveling.title'),
    about: joined(t(`globalLeveling.boards.${by}`), t(`periods.${period}`)),
    places: [
      ...servers.map(({ server, xp, people }) => ({ who: server, value: xpOf(xp), detail: t('global.people', { count: people }) })),
      ...members.map(({ person, xp, servers: on }) => ({ who: person, value: xpOf(xp), detail: t('global.servers', { count: on }) })),
    ],
  });
}

/** Who has the most XP on a server. */
export async function serverLeveling(locale: Locale, serverId: string, query: Query) {
  const [t, tRounds, format, { server, rounds, round, total, entries }] = await Promise.all([
    getTranslations({ locale, namespace: 'leaderboard' }),
    getTranslations({ locale, namespace: 'rounds' }),
    getFormatter({ locale }),
    fetchLeaderboard(serverId, { period: query('period'), page: null }, null),
  ]);
  const shown = rounds.find(({ id }) => id === round);
  return board({
    locale,
    server,
    title: drawable(server.name),
    about: joined(t('boards.leveling'), shown ? drawable(roundPeriodName(shown, t, tRounds)) : t('periods.allTime'), t('people', { count: total })),
    places: entries.map(({ person, level, xp }) => ({ who: person, value: t('level', { level }), detail: t('xp', { xp: format.number(xp) }) })),
  });
}

/** How a server's counting game is going, and who counted the most. */
export async function serverCounting(locale: Locale, serverId: string) {
  const [t, format, { server, game, entries }] = await Promise.all([
    getTranslations({ locale, namespace: 'leaderboard' }),
    getFormatter({ locale }),
    fetchCounting(serverId, null, null),
  ]);
  const counters = await load(
    entries.slice(0, PLACES).map(({ person, counted }) => ({ who: person, value: format.number(counted), detail: '' })),
    locale,
    64,
  );
  const facts = [
    { label: t('counting.highest'), value: format.number(game.highest) },
    { label: t('counting.current'), value: format.number(game.current) },
    { label: t('counting.globalRank'), value: game.globalRank === null ? '-' : `#${format.number(game.globalRank)}` },
  ];
  return frame({
    title: drawable(server.name),
    about: joined(t('boards.counting'), game.lives ? t('counting.livesLeft', game.lives) : t('counting.noLives')),
    icon: await serverIcon(server),
    ...(counters.length === 0 && { mascot: { width: 260, left: 470, top: 350 } }),
    children: (
      <Column style={{ flex: 1, justifyContent: 'space-between', marginTop: 34 }}>
        <Row style={{ gap: 24 }}>
          {facts.map(({ label, value }) => (
            <Column key={label} style={{ ...CARD, flexDirection: 'column', flex: 1, padding: '22px 30px' }}>
              <div style={{ ...MUTED, fontSize: TEXT.small }}>{label}</div>
              <div style={{ ...heading(TEXT.title), color: COLORS.primary }}>{value}</div>
            </Column>
          ))}
        </Row>
        {counters.length > 0 && (
          <Column>
            <div style={heading(TEXT.lead, 800)}>{t('counting.counters')}</div>
            <Row style={{ gap: 24, marginTop: 14 }}>
              {counters.map(({ name, initials, picture, value }, index) => (
                <Row key={index} style={{ ...CARD, width: 341, alignItems: 'center', padding: 18 }}>
                  <Portrait picture={picture} initials={initials} size={72} square={false} ring={STEPS[index].ring} />
                  <Column style={{ marginLeft: 16, width: 205 }}>
                    <div style={{ ...heading(TEXT.body, 800), ...ONE_LINE, maxWidth: 205 }}>{name}</div>
                    <div style={{ ...MUTED, fontSize: TEXT.small }}>{value}</div>
                  </Column>
                </Row>
              ))}
            </Row>
          </Column>
        )}
      </Column>
    ),
  });
}
