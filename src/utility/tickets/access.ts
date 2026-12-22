import { type CategoryChannel, ChannelType, type Guild, type GuildMember, type PermissionsString } from 'discord.js';

import type { TicketType, TicketPanel } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import { missingBotPermissions } from 'utility/settings';

/** What the bot needs where ticket channels are made: making them, setting who can see them, and posting in them. */
export const TICKET_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'ManageChannels', 'ManageRoles', 'SendMessages', 'ReadMessageHistory'];
/** What the bot needs in the panel's channel to open tickets as private threads under it, and to lock them once closed. */
export const TICKET_THREAD_PERMISSIONS: PermissionsString[] = [
  'ViewChannel',
  'SendMessages',
  'CreatePrivateThreads',
  'SendMessagesInThreads',
  'ManageThreads',
  'ReadMessageHistory',
];
/** What the bot needs in a log channel, which gets the transcripts as files. */
export const TICKET_LOG_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages', 'AttachFiles'];

/** The panel a type belongs to, as much as the type needs of it. */
type TypeWithPanel = TicketType & { panel: Pick<TicketPanel, 'channelId'> };

/** Where a channel type's tickets open: its own category, or the panel's channel's. Null if there's none, which opens them outside any category. */
export function ticketCategory(guild: Guild, type: TypeWithPanel): CategoryChannel | null {
  const id = type.categoryId ?? guild.channels.cache.get(type.panel.channelId)?.parentId;
  const category = id ? guild.channels.cache.get(id) : null;
  return category?.type === ChannelType.GuildCategory ? category : null;
}

/** What has no room for another ticket: the server, the category it would open in, or the server's active threads. */
export type FullPlace = 'server' | 'category' | 'threads';

export const isCategoryFull = (category: CategoryChannel) => category.children.cache.size >= DiscordLimits.channelsPerCategory;

/**
 * What has no room for another ticket of a type, or null if one fits, as far as the bot knows. It can't see every thread, so for those
 * only Discord knows, which refuses to make one.
 */
export function fullPlace(guild: Guild, type: TypeWithPanel): FullPlace | null {
  if (type.mode === 'thread') return null;
  if (guild.channels.cache.filter((channel) => !channel.isThread()).size >= DiscordLimits.channelsPerServer) return 'server';
  const category = ticketCategory(guild, type);
  return category && isCategoryFull(category) ? 'category' : null;
}

/** The permissions the bot is missing to open a type's tickets: in the category or on the server for channels, in the panel's channel for threads. */
export function missingTicketPermissions(guild: Guild, type: TypeWithPanel): PermissionsString[] {
  if (type.mode === 'thread') {
    // Without the channel, nothing can be opened, which the panel's own status already says
    return guild.channels.cache.has(type.panel.channelId) ? missingBotPermissions(guild, type.panel.channelId, TICKET_THREAD_PERMISSIONS) : [];
  }
  const category = ticketCategory(guild, type);
  if (category) return missingBotPermissions(guild, category.id, TICKET_CHANNEL_PERMISSIONS);
  const me = guild.members.me;
  return me ? TICKET_CHANNEL_PERMISSIONS.filter((permission) => !me.permissions.has(permission)) : [];
}

/** Whether tickets can be private threads under a panel's channel, which they can't in announcement channels. */
export const canHaveTicketThreads = (guild: Guild, channelId: string) => guild.channels.cache.get(channelId)?.type === ChannelType.GuildText;

/** Whether someone handles a type's tickets: they have one of its staff roles, or can manage the server, who can see every ticket anyway. */
export function isTicketStaff(member: GuildMember, type: Pick<TicketType, 'staffRoleIds'> | null): boolean {
  if (member.permissions.has('ManageGuild')) return true;
  return type !== null && type.staffRoleIds.some((roleId) => member.roles.cache.has(roleId));
}
