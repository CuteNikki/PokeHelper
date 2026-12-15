import type { Client, Guild, GuildMember } from 'discord.js';

import { ApiError } from 'api/error';

import { fetchMember } from 'utility/discord';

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
