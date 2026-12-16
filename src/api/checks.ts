import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { ApiError } from 'api/error';

import { guildTranslate } from 'utility/i18next';
import { POST_CHANNEL_TYPES, roleRefusal } from 'utility/settings';
import { welcomeChannelProblem } from 'utility/welcome/message';

/** Refuse a channel the bot can't post in. One that was already picked stays, as it may only be gone or closed for a while. */
export function checkChannel(guild: Guild, channelId: string | null, current: string | null) {
  if (channelId === null || channelId === current) return;
  if (welcomeChannelProblem(guild, channelId).problem !== null) throw new ApiError('channel');
}

/** Refuse a channel that something staying there can't be posted in, like a role menu. The one it's in already stays too. */
export function checkPostChannel(guild: Guild, channelId: string | null, current: string | null) {
  if (channelId === null || channelId === current) return;
  if (!POST_CHANNEL_TYPES.some((type) => guild.channels.cache.get(channelId)?.type === type)) throw new ApiError('channel');
  checkChannel(guild, channelId, current);
}

/** Refuse roles the bot or whoever asks can't give, besides the ones that were already there. */
export function checkRoles({ guild, member }: Access, roleIds: string[], current: string[]) {
  const isRefused = (roleId: string) => !guild.roles.cache.has(roleId) || roleRefusal(guild, roleId, member, guildTranslate(guild)) !== null;
  if (roleIds.some((roleId) => !current.includes(roleId) && isRefused(roleId))) throw new ApiError('role');
}
