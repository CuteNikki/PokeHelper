import type { Client, Guild, GuildMember } from 'discord.js';

import { ApiError } from 'api/error';

import { fetchMember } from 'utility/discord';
import { SECOND } from 'utility/duration';

/** A server, and whoever asks about it, who may manage it. */
export interface Access {
  guild: Guild;
  member: GuildMember;
}

/**
 * The server someone wants to look at or change, if they may. Asked Discord every time rather than taken from the dashboard, so someone who
 * lost their permissions can't change anything anymore, however long they've been logged in.
 */
export async function requireAccess(client: Client, guildId: string, userId: string): Promise<Access> {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new ApiError('notFound');
  if (!guild.available) throw new ApiError('unavailable');
  const member = await fetchMember(guild, userId);
  if (member === undefined) throw new ApiError('unavailable');
  // The same one the settings commands need
  if (!member?.permissions.has('ManageGuild')) throw new ApiError('forbidden');
  return { guild, member };
}

/** How long a check is taken again for what changes nothing, like drawing a card as it's designed, which asks many times a second. */
const RECENT_ACCESS = { time: 30 * SECOND, count: 200 };
const recent = new Map<string, { access: Access; at: number }>();

/**
 * Like {@link requireAccess}, but taking a check from the last moments, as asking Discord takes a while. Only for what saves
 * nothing and shows someone nothing but their own things or how far something is, so losing their permissions just then changes nothing.
 */
export async function requireRecentAccess(client: Client, guildId: string, userId: string): Promise<Access> {
  const key = `${guildId}:${userId}`;
  const kept = recent.get(key);
  if (kept && Date.now() - kept.at < RECENT_ACCESS.time) return kept.access;
  const access = await requireAccess(client, guildId, userId);
  recent.delete(key);
  recent.set(key, { access, at: Date.now() });
  if (recent.size > RECENT_ACCESS.count) recent.delete(recent.keys().next().value!);
  return access;
}
