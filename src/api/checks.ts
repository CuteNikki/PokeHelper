import type { ChannelType, Guild, PermissionsString } from 'discord.js';

import type { Access } from 'api/access';
import { ApiError } from 'api/error';

import { guildTranslate } from 'utility/i18next';
import { MESSAGE_CHANNEL_TYPES, missingBotPermissions, POST_CHANNEL_TYPES, roleRefusal } from 'utility/settings';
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

const isBlocked = (guild: Guild, channelId: string, permissions: PermissionsString[]) => missingBotPermissions(guild, channelId, permissions).length > 0;

/** The channels of some kinds where the bot is missing permissions. */
export const blockedChannels = (guild: Guild, types: ChannelType[], permissions: PermissionsString[]) =>
  guild.channels.cache.filter(({ id, type }) => types.includes(type) && isBlocked(guild, id, permissions)).map(({ id }) => id);

/** The channels something could be posted in, if the bot wasn't missing a permission it needs for it there. */
export const blockedPostChannels = (guild: Guild, permissions: PermissionsString[]) => blockedChannels(guild, POST_CHANNEL_TYPES, permissions);

/** Refuse a channel where the bot is missing a permission it needs there, besides the one that was already picked. */
export function checkOpenChannel(guild: Guild, channelId: string | null, current: string | null, permissions: PermissionsString[]) {
  checkPostChannel(guild, channelId, current);
  if (channelId !== null && channelId !== current && isBlocked(guild, channelId, permissions)) throw new ApiError('channel');
}

/** Refuse a channel of another kind or where the bot is missing permissions. One that was already picked stays, as it may only be closed for a while. */
export function checkChannelFor(guild: Guild, channelId: string | null, current: string | null, types: ChannelType[], permissions: PermissionsString[]) {
  if (channelId === null || channelId === current) return;
  const channel = guild.channels.cache.get(channelId);
  if (!channel || !types.includes(channel.type) || isBlocked(guild, channelId, permissions)) throw new ApiError('channel');
}

/** Refuse channels and categories the server doesn't have, besides the ones that were already there, which may be deleted by now. */
export function checkKnownChannels(guild: Guild, channelIds: string[], current: string[]) {
  const isKnown = (id: string) => MESSAGE_CHANNEL_TYPES.some((type) => guild.channels.cache.get(id)?.type === type);
  if (channelIds.some((id) => !current.includes(id) && !isKnown(id))) throw new ApiError('invalid');
}

/** Refuse roles the server doesn't have, besides the ones that were already there. They don't have to be ones that can be given. */
export function checkKnownRoles(guild: Guild, roleIds: string[], current: string[]) {
  if (roleIds.some((id) => !current.includes(id) && (id === guild.id || !guild.roles.cache.has(id)))) throw new ApiError('invalid');
}

/** Refuse roles the bot or whoever asks can't give, besides the ones that were already there. */
export function checkRoles({ guild, member }: Access, roleIds: string[], current: string[]) {
  const isRefused = (roleId: string) => !guild.roles.cache.has(roleId) || roleRefusal(guild, roleId, member, guildTranslate(guild)) !== null;
  if (roleIds.some((roleId) => !current.includes(roleId) && isRefused(roleId))) throw new ApiError('role');
}
