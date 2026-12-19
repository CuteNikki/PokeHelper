import { AsyncLocalStorage } from 'node:async_hooks';

import type { Guild } from 'discord.js';

import type { ChangeAction, ChangeField, ChangeValue } from 'api/types';

import { addChangeEntry, forgetOldChanges } from 'database/history';

import { DAY } from 'utility/duration';
import { logger } from 'utility/logger';

/** How long changes are kept. */
const KEPT = 90 * DAY;
/** How deep settings are looked into for what changed. Deeper, a part counts as changed as a whole, like a message. */
const MAX_DEPTH = 3;
/** The most of a text kept, and the most entries of a list. */
const MAX_TEXT = 200;
const MAX_ITEMS = 25;
const SNOWFLAKE = /^\d{16,20}$/;

/** Who is changing something right now, and where. */
export interface Actor {
  userId: string;
  source: 'dashboard' | 'discord';
}

const actors = new AsyncLocalStorage<Actor>();

/** Run something for someone, so what it changes on a server is in the server's history as theirs. */
export const asActor = <T>(actor: Actor, run: () => T) => actors.run(actor, run);

/** A value as it's kept in the history, with the names channels, roles and people have now, as they may be gone later. */
export function changeValueOf(guild: Guild, value: unknown): ChangeValue {
  if (value === null || value === undefined) return { kind: 'none' };
  if (typeof value === 'boolean') return { kind: 'bool', value };
  if (typeof value === 'number') return { kind: 'number', value };
  if (typeof value === 'string') {
    if (SNOWFLAKE.test(value)) {
      const channel = guild.channels.cache.get(value);
      if (channel) return { kind: 'channel', id: value, name: channel.name };
      const role = guild.roles.cache.get(value);
      if (role) return { kind: 'role', id: value, name: role.name };
      const user = guild.members.cache.get(value)?.displayName ?? guild.client.users.cache.get(value)?.displayName;
      if (user) return { kind: 'user', id: value, name: user };
    }
    return { kind: 'text', value: value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT - 1)}…` : value };
  }
  if (Array.isArray(value)) {
    if (value.every((item) => item === null || typeof item !== 'object'))
      return { kind: 'list', items: value.slice(0, MAX_ITEMS).map((item) => changeValueOf(guild, item)) };
    return { kind: 'count', value: value.length };
  }
  return { kind: 'other' };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** What's different between settings before and after, each by its place in them, like channels.joins. */
export function diffSettings(guild: Guild, before: unknown, after: unknown, key = '', depth = 0): ChangeField[] {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  if (isRecord(before) && isRecord(after) && depth < MAX_DEPTH) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    return keys.flatMap((name) => diffSettings(guild, before[name], after[name], key ? `${key}.${name}` : name, depth + 1));
  }
  return [{ key, label: null, before: changeValueOf(guild, before), after: changeValueOf(guild, after) }];
}

interface Change {
  guildId: string;
  /** The page or feature, like logs or role-menus. */
  area: string;
  action: ChangeAction;
  /** The name of what was changed, for things a server has several of. */
  item?: string | null;
  fields?: ChangeField[];
}

/**
 * Note a change in the server's history, as made by whoever is changing things right now. Without anyone, like for a giveaway that
 * ends by itself, nothing is noted. Never fails what was changed: a history that can't be written is only logged.
 */
export function recordChange({ guildId, area, action, item = null, fields = [] }: Change) {
  const actor = actors.getStore();
  if (!actor || (action === 'changed' && fields.length === 0)) return;
  addChangeEntry({ guildId, userId: actor.userId, source: actor.source, area, action, item, fields: fields as object[] }).catch((error) =>
    logger.error(error, `Failed to note a change on ${guildId}`),
  );
}

export const runHistoryCleanup = (now = Date.now()) => forgetOldChanges(new Date(now - KEPT));
