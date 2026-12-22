import { ChannelType, type Guild, type GuildMember, type PermissionsString, type TextChannel } from 'discord.js';

import type { GuildModmail } from 'database/modmail';

import { missingBotPermissions } from 'utility/settings';

/** What the bot needs in the staff's channel: a thread per conversation, and a webhook to post as the member writing. */
export const MODMAIL_PERMISSIONS: PermissionsString[] = [
  'ViewChannel',
  'SendMessages',
  'CreatePublicThreads',
  'SendMessagesInThreads',
  'ManageThreads',
  'ManageWebhooks',
  'ReadMessageHistory',
  'AddReactions',
  'AttachFiles',
];

/** Whether everyone on the server can see a channel, which the staff's can't be, as what members write is meant for the staff only. */
export const isSeenByEveryone = (guild: Guild, channelId: string) =>
  guild.channels.cache.get(channelId)?.permissionsFor(guild.roles.everyone)?.has('ViewChannel') ?? false;

/** Why nobody can write to a server's staff right now, or null if they can. */
export type ModmailProblem = 'off' | 'noChannel' | 'seenByEveryone' | 'permissions';

export function modmailProblem(guild: Guild, config: Pick<GuildModmail, 'enabled' | 'channelId'> | null): ModmailProblem | null {
  if (!config?.enabled) return 'off';
  if (!config.channelId || guild.channels.cache.get(config.channelId)?.type !== ChannelType.GuildText) return 'noChannel';
  if (isSeenByEveryone(guild, config.channelId)) return 'seenByEveryone';
  return missingBotPermissions(guild, config.channelId, MODMAIL_PERMISSIONS).length > 0 ? 'permissions' : null;
}

/** The staff's channel, or null while nobody can write there. */
export function modmailChannel(guild: Guild, config: Pick<GuildModmail, 'enabled' | 'channelId'> | null): TextChannel | null {
  const channel = config?.channelId && !modmailProblem(guild, config) ? guild.channels.cache.get(config.channelId) : null;
  return channel?.type === ChannelType.GuildText ? channel : null;
}

/** Whether someone is staff, which is whoever can see the staff's channel. */
export const isModmailStaff = (member: GuildMember, channelId: string | null | undefined) =>
  Boolean(channelId && member.guild.channels.cache.get(channelId)?.permissionsFor(member).has('ViewChannel'));
