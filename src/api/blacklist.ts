import { type Client, RESTJSONErrorCodes } from 'discord.js';

import { requireDeveloper } from 'api/admin';
import { asBoolean, asFields, asOneOf, asSnowflake, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import type {
  BlacklistAnswer,
  BlacklistEntryAnswer,
  BlacklistInput,
  BlacklistKind,
  BlacklistPerson,
  BlacklistSummary,
  MyBlacklistAnswer,
  MyBlacklistEntry,
} from 'api/types';

import {
  BLACKLIST_STATES,
  type BlacklistEntry,
  denyBlacklistAppeal,
  getBlacklistEntry,
  getLatestServerEntries,
  getLatestUserEntry,
  getOtherEntries,
  isActive,
  listBlacklistEntries,
} from 'database/blacklist';

import {
  addToBlacklist,
  appealBlacklist,
  changeBlacklistEnd,
  changeBlacklistReason,
  deleteFromBlacklist,
  liftBlacklist,
  MAX_BLACKLIST_APPEAL,
  MAX_BLACKLIST_DAYS,
  MAX_BLACKLIST_REASON,
} from 'utility/blacklist';
import { isDeveloper } from 'utility/developers';
import { isDiscordError } from 'utility/discord';
import { DAY } from 'utility/duration';
import { clampPage } from 'utility/pagination';

/** How big their pictures are asked for, twice the size they're shown in, for sharp screens. */
const AVATAR_SIZE = 64;
/** How many entries a page of the list shows. */
const LIST_PAGE_SIZE = 20;
/** How many other entries about the same user or server an entry's page shows. */
const MAX_OTHERS = 10;
/** The longest search, as names can't be longer. */
const MAX_SEARCH = 100;

const LIMITS = { reason: MAX_BLACKLIST_REASON, days: MAX_BLACKLIST_DAYS };

const asKind = asOneOf<BlacklistKind>(['user', 'server']);
const asReason = (value: unknown) => orNull(asText(MAX_BLACKLIST_REASON))(value)?.trim() || null;

/** When an entry runs out: a time ahead that isn't too far away, or null for good. */
function asEnd(value: unknown, now: number): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= now || value - now > MAX_BLACKLIST_DAYS * DAY) throw new ApiError('invalid');
  return value;
}

export function asBlacklistInput(value: unknown, now = Date.now()): BlacklistInput {
  const fields = asFields(value);
  return { kind: asKind(fields.kind), id: asSnowflake(fields.id), reason: asReason(fields.reason), expiresAt: asEnd(fields.expiresAt, now) };
}

const summaryOf = (entry: BlacklistEntry): BlacklistSummary => ({
  id: entry.id,
  number: entry.number,
  kind: entry.kind,
  targetId: entry.targetId,
  serverName: entry.name,
  moderatorId: entry.moderatorId,
  reason: entry.reason,
  createdAt: entry.createdAt.getTime(),
  expiresAt: entry.expiresAt?.getTime() ?? null,
  endedAt: entry.endedAt?.getTime() ?? null,
  ending: entry.ending,
  appealedAt: entry.appealedAt?.getTime() ?? null,
  appealDeniedAt: entry.appealDeniedAt?.getTime() ?? null,
});

/** The users entries are about and the developers who made or ended them, without those Discord doesn't know anymore. */
async function peopleOf(client: Client<true>, entries: BlacklistEntry[]): Promise<BlacklistPerson[]> {
  const ids = entries.flatMap(({ kind, targetId, moderatorId, endedById, appealedById, appealDeniedById }) =>
    [kind === 'user' ? targetId : null, moderatorId, endedById, appealedById, appealDeniedById].filter((id) => id !== null),
  );
  const users = await Promise.all([...new Set(ids)].map((id) => client.users.fetch(id).catch(() => null)));
  return users.flatMap((user) =>
    user ? [{ id: user.id, username: user.username, name: user.displayName, avatar: user.displayAvatarURL({ size: AVATAR_SIZE }) }] : [],
  );
}

/** A page of the entries, newest first, in one state or all, found by a part of an ID or name. Pages count from 1. */
export async function getBlacklistPage(client: Client<true>, userId: string, params: URLSearchParams): Promise<BlacklistAnswer> {
  await requireDeveloper(client, userId);
  const asked = params.get('state');
  const state = asked ? asOneOf(BLACKLIST_STATES)(asked) : null;
  const text = (params.get('search') ?? '').trim().slice(0, MAX_SEARCH);
  const query = text.toLowerCase();
  // Users' names aren't stored, so they're found by name among those the bot knows
  const search = text
    ? {
        text,
        userIds: client.users.cache.filter((user) => [user.username, user.displayName].some((name) => name.toLowerCase().includes(query))).map(({ id }) => id),
      }
    : null;
  const { counts } = await listBlacklistEntries(state, search, 0, 0);
  const total = state ? counts[state] : counts.active + counts.over;
  const { page, pages } = clampPage(Number(params.get('page') ?? 1) - 1, total, LIST_PAGE_SIZE);
  const { entries } = await listBlacklistEntries(state, search, page * LIST_PAGE_SIZE, LIST_PAGE_SIZE);
  return {
    entries: entries.map(summaryOf),
    state,
    search: text,
    counts,
    total,
    page: page + 1,
    pages,
    people: await peopleOf(client, entries),
    limits: LIMITS,
  };
}

async function answerOf(client: Client<true>, id: string): Promise<BlacklistEntryAnswer> {
  const entry = await getBlacklistEntry(id);
  if (!entry) throw new ApiError('gone');
  const others = await getOtherEntries(entry, MAX_OTHERS);
  return {
    ...summaryOf(entry),
    endedById: entry.endedById,
    endReason: entry.endReason,
    isActive: isActive(entry),
    appealText: entry.appealText,
    appealedById: entry.appealedById,
    appealDeniedById: entry.appealDeniedById,
    appealAnswer: entry.appealAnswer,
    others: others.map(summaryOf),
    people: await peopleOf(client, [entry, ...others]),
    limits: LIMITS,
  };
}

export async function getBlacklistEntryPage(client: Client<true>, userId: string, id: string): Promise<BlacklistEntryAnswer> {
  await requireDeveloper(client, userId);
  return answerOf(client, id);
}

export async function createBlacklistEntryHere(client: Client<true>, userId: string, body: unknown): Promise<BlacklistEntryAnswer> {
  await requireDeveloper(client, userId);
  const { kind, id, reason, expiresAt } = asBlacklistInput(body);
  if (kind === 'server') {
    if (id === process.env.DEV_GUILD_ID) throw new ApiError('ownBlacklist');
  } else {
    if (id === client.user.id || (await isDeveloper(client, id))) throw new ApiError('ownBlacklist');
    // A mistyped ID would do nothing without anyone noticing. Whether a server's is right can't be asked for ones the bot isn't on
    await client.users.fetch(id).catch((error: unknown) => {
      throw new ApiError(isDiscordError(error, RESTJSONErrorCodes.UnknownUser) ? 'unknownUser' : 'unavailable');
    });
  }
  const created = await addToBlacklist(client, {
    kind,
    targetId: id,
    moderatorId: userId,
    reason,
    expiresAt: expiresAt === null ? null : new Date(expiresAt),
  });
  return answerOf(client, created.id);
}

export async function saveBlacklistReason(client: Client<true>, userId: string, id: string, body: unknown): Promise<BlacklistEntryAnswer> {
  await requireDeveloper(client, userId);
  if (!(await changeBlacklistReason(id, asReason(asFields(body).reason)))) throw new ApiError('gone');
  return answerOf(client, id);
}

export async function saveBlacklistEnd(client: Client<true>, userId: string, id: string, body: unknown): Promise<BlacklistEntryAnswer> {
  await requireDeveloper(client, userId);
  const end = asEnd(asFields(body).expiresAt, Date.now());
  if (!(await changeBlacklistEnd(id, end === null ? null : new Date(end)))) throw new ApiError('notRunning');
  return answerOf(client, id);
}

/** End an active entry now, noting who did it and why. */
export async function liftBlacklistEntry(client: Client<true>, userId: string, id: string, body: unknown): Promise<BlacklistEntryAnswer> {
  await requireDeveloper(client, userId);
  const { reason, isAppealed } = asFields(body);
  if (!(await liftBlacklist(id, userId, asReason(reason), asBoolean(isAppealed)))) throw new ApiError('notRunning');
  return answerOf(client, id);
}

/** Turn an appeal down, with what the user is told. The entry goes on. */
export async function denyAppeal(client: Client<true>, userId: string, id: string, body: unknown): Promise<BlacklistEntryAnswer> {
  await requireDeveloper(client, userId);
  if (!(await denyBlacklistAppeal(id, userId, asReason(asFields(body).reason)))) throw new ApiError('notRunning');
  return answerOf(client, id);
}

/** Delete an entry, like one made by mistake. Whoever it's about can use the bot again if it was active. */
export async function removeBlacklistEntry(client: Client<true>, userId: string, id: string): Promise<null> {
  await requireDeveloper(client, userId);
  if (!(await deleteFromBlacklist(id))) throw new ApiError('gone');
  return null;
}

/** What someone sees of an entry on the appeal page, or null once it's over without an appeal. Who decided it isn't said. */
function mineOf(entry: BlacklistEntry | null | undefined): MyBlacklistEntry | null {
  if (!entry) return null;
  const isOn = isActive(entry);
  if (!isOn && entry.ending !== 'appealed') return null;
  return {
    reason: entry.reason,
    createdAt: entry.createdAt.getTime(),
    expiresAt: entry.expiresAt?.getTime() ?? null,
    appeal: entry.appealedAt && {
      text: entry.appealText,
      at: entry.appealedAt.getTime(),
      deniedAt: entry.appealDeniedAt?.getTime() ?? null,
      answer: entry.appealAnswer,
    },
    accepted: isOn ? null : { answer: entry.endReason },
  };
}

/**
 * Whether whoever asks or the servers they manage are on the blacklist, why and until when, and how the appeals go.
 * @param serverIds The servers they manage, which the website asked Discord for, as the bot isn't on them to check it itself.
 */
export async function getMyBlacklist(userId: string, serverIds: string[]): Promise<MyBlacklistAnswer> {
  const [mine, servers] = await Promise.all([getLatestUserEntry(userId), getLatestServerEntries(serverIds)]);
  return {
    mine: mineOf(mine),
    servers: servers.flatMap((entry) => {
      const shown = mineOf(entry);
      return shown ? [{ ...shown, id: entry.targetId }] : [];
    }),
    maxAppeal: MAX_BLACKLIST_APPEAL,
  };
}

/** Appeal for themselves or a server they manage, once per entry. */
export async function sendMyAppeal(client: Client<true>, userId: string, serverIds: string[], body: unknown): Promise<MyBlacklistAnswer> {
  const fields = asFields(body);
  const text = asText(MAX_BLACKLIST_APPEAL)(fields.text).trim();
  const serverId = orNull(asSnowflake)(fields.serverId);
  if (!text) throw new ApiError('invalid');
  if (serverId !== null && !serverIds.includes(serverId)) throw new ApiError('forbidden');
  const entry = serverId === null ? await getLatestUserEntry(userId) : (await getLatestServerEntries([serverId]))[0];
  if (!entry || !isActive(entry) || !(await appealBlacklist(client, entry, userId, text))) throw new ApiError('gone');
  return getMyBlacklist(userId, serverIds);
}
