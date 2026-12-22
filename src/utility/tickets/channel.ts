import {
  ChannelType,
  type Guild,
  type CategoryChannel,
  DiscordAPIError,
  type GuildTextBasedChannel,
  type OverwriteData,
  OverwriteType,
  PermissionFlagsBits,
  PermissionsBitField,
  RESTJSONErrorCodes,
  type PrivateThreadChannel,
  type TextChannel,
  ThreadAutoArchiveDuration,
} from 'discord.js';

import type { Ticket, TicketStatus, TicketTypeWithPanel } from 'database/tickets';

import { isDiscordError } from 'utility/discord';
import { logger } from 'utility/logger';
import { type FullPlace, isCategoryFull, ticketCategory } from 'utility/tickets/access';

/**
 * Where tickets happen: a channel only the staff, whoever opened it and whoever was added can see, or a private thread they're all
 * added to. A channel's permissions are always worked out from the ticket, never read back, so they can't drift apart from it.
 */

/** The channel of a ticket: a text channel, or a private thread. */
export type TicketChannel = TextChannel | PrivateThreadChannel;

/** The longest a channel's name can be. */
const MAX_NAME_LENGTH = 100;
/** How many digits a ticket's number has in its name at least, so they line up in the channel list. */
const NUMBER_DIGITS = 4;

/** What staff, whoever opened a ticket and whoever was added need to talk in it. */
const MEMBER =
  PermissionFlagsBits.ViewChannel |
  PermissionFlagsBits.SendMessages |
  PermissionFlagsBits.ReadMessageHistory |
  PermissionFlagsBits.AttachFiles |
  PermissionFlagsBits.EmbedLinks |
  PermissionFlagsBits.AddReactions;
/** What's left of it in a closed ticket, which can be read but not written in. */
const READ_ONLY = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.ReadMessageHistory;
/** What the bot needs on every ticket channel, as a member overwrite so no role overwrite can lock it out. */
const BOT = MEMBER | PermissionFlagsBits.ManageChannels;

/** A ticket's number as it's in its name, like `0042`. */
export const ticketNumber = (number: number) => String(number).padStart(NUMBER_DIGITS, '0');

/** A ticket's name from its type's format, like `support-0042`. */
export function ticketName(format: string, values: { number: number; type: string; user: string }): string {
  const name = format.replace(/\{(number|type|user)\}/gi, (_match, key: string) => {
    switch (key.toLowerCase()) {
      case 'number':
        return ticketNumber(values.number);
      case 'type':
        return values.type;
      default:
        return values.user;
    }
  });
  // A format of only spaces would leave no name, which Discord refuses
  return (name.trim() || String(values.number)).slice(0, MAX_NAME_LENGTH);
}

/**
 * A ticket channel's permission overwrites: nobody but the bot, the staff roles that still exist, and its members, who are whoever
 * opened it and whoever was added. Once it's closed, the members can still read it but not write. Only permissions the bot has itself
 * are set, as Discord refuses the rest.
 */
export function ticketOverwrites(guild: Guild, staffRoleIds: string[], status: TicketStatus, memberIds: string[]): OverwriteData[] {
  const me = guild.members.me;
  const settable = me?.permissions.has(PermissionFlagsBits.Administrator) ? PermissionsBitField.All : (me?.permissions.bitfield ?? 0n);
  const members = status === 'open' ? { allow: MEMBER, deny: 0n } : { allow: READ_ONLY, deny: MEMBER & ~READ_ONLY };

  return [
    { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: PermissionFlagsBits.ViewChannel & settable },
    { id: guild.client.user.id, type: OverwriteType.Member, allow: BOT & settable },
    ...staffRoleIds.filter((id) => guild.roles.cache.has(id)).map((id) => ({ id, type: OverwriteType.Role, allow: MEMBER & settable })),
    ...memberIds.map((id) => ({ id, type: OverwriteType.Member, allow: members.allow & settable, deny: members.deny & settable })),
  ];
}

/**
 * Only IDs of people on the server, as Discord refuses overwrites for anyone else, like someone who opened a ticket and left. Other
 * problems, like Discord being down, are thrown, so nobody loses their access over them.
 */
async function onServer(guild: Guild, ids: string[]): Promise<string[]> {
  const found = await Promise.all(
    ids.map(async (id) => {
      if (guild.members.cache.has(id)) return id;
      try {
        await guild.members.fetch(id);
        return id;
      } catch (error) {
        if (isDiscordError(error, RESTJSONErrorCodes.UnknownMember, RESTJSONErrorCodes.UnknownUser)) return null;
        throw error;
      }
    }),
  );
  return found.filter((id) => id !== null);
}

/** The members who have one of a type's staff roles, which a private thread has to add one by one. */
async function staffMembers(guild: Guild, staffRoleIds: string[]) {
  await loadMembers(guild);
  return guild.members.cache.filter((member) => !member.user.bot && staffRoleIds.some((id) => member.roles.cache.has(id)));
}

/** Servers whose members were all loaded since the bot started. The members intent keeps them up to date after. */
const loadedGuilds = new Set<string>();

async function loadMembers(guild: Guild) {
  if (loadedGuilds.has(guild.id)) return;
  await guild.members.fetch();
  loadedGuilds.add(guild.id);
}

/** Add members to a private thread, leaving out those who can't be added, like someone who left the server. */
async function addToThread(thread: PrivateThreadChannel, userIds: Iterable<string>) {
  for (const id of userIds) {
    await thread.members.add(id).catch((error: unknown) => logger.warn(error, `Failed to add ${id} to the ticket thread ${thread.id}`));
  }
}

/** Make the channel or private thread of a new ticket. Throws if Discord refuses, like when the bot is missing permissions. */
export async function createTicketChannel(guild: Guild, type: TicketTypeWithPanel, name: string, openerId: string, number: number): Promise<TicketChannel> {
  if (type.mode === 'thread') {
    const parent = guild.channels.cache.get(type.panel.channelId);
    if (parent?.type !== ChannelType.GuildText) throw new Error(`The panel channel ${type.panel.channelId} can't have private threads`);
    const thread = await parent.threads.create({
      name,
      type: ChannelType.PrivateThread,
      // Only the bot adds people, so nobody can bring in someone the ticket isn't for
      invitable: false,
      autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
      reason: `Ticket #${number}`,
    });
    if (thread.type !== ChannelType.PrivateThread) throw new Error(`Discord made a public thread for ticket #${number}`);
    await addToThread(thread, [openerId]);
    const staff = await staffMembers(guild, type.staffRoleIds).catch((error: unknown) => {
      logger.warn(error, `Failed to load the staff of guild ${guild.id} for a ticket thread`);
      return null;
    });
    if (staff) await addToThread(thread, staff.keys());
    return thread;
  }

  return guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: ticketCategory(guild, type),
    permissionOverwrites: ticketOverwrites(guild, type.staffRoleIds, 'open', [openerId]),
    reason: `Ticket #${number}`,
  });
}

/** What Discord says is full when it refused to make a ticket's channel or to move it, or null if that wasn't why. */
export function fullPlaceOf(error: unknown): FullPlace | null {
  if (!(error instanceof DiscordAPIError)) return null;
  if (error.code === RESTJSONErrorCodes.MaximumNumberOfGuildChannelsReached) return 'server';
  if (error.code === RESTJSONErrorCodes.MaximumActiveThreads) return 'threads';
  // A full category is only a problem with the field for it
  return JSON.stringify(error.rawError).includes('CHANNEL_PARENT_MAX_CHANNELS') ? 'category' : null;
}

/**
 * Move a ticket's channel to a category, or out of any, with the permissions it has. A ticket is as closed or open without it, so when
 * it can't be moved it stays where it is.
 * @returns Why it wasn't moved, or null if it was.
 */
export async function moveTicketChannel(channel: TextChannel, category: CategoryChannel | null, number: number): Promise<'full' | 'failed' | null> {
  if (channel.parentId === (category?.id ?? null)) return null;
  if (category && isCategoryFull(category)) return 'full';
  try {
    await channel.setParent(category, { lockPermissions: false, reason: `Ticket #${number}` });
    return null;
  } catch (error) {
    if (fullPlaceOf(error)) return 'full';
    logger.warn(error, `Failed to move the channel of ticket #${number} in guild ${channel.guild.id}`);
    return 'failed';
  }
}

/** The channel of a ticket, if it's still there. */
export function findTicketChannel(guild: Guild, channelId: string): TicketChannel | null {
  const channel = guild.channels.cache.get(channelId);
  if (channel?.type === ChannelType.GuildText || channel?.type === ChannelType.PrivateThread) return channel;
  return null;
}

/** The roles a ticket channel lets in now, for a ticket whose type was deleted, so its staff keep seeing it. */
const currentStaffRoles = (channel: TextChannel) =>
  channel.permissionOverwrites.cache.filter((overwrite) => overwrite.type === OverwriteType.Role && overwrite.id !== channel.guild.id).map(({ id }) => id);

/**
 * Put who can see and write in a ticket in line with it: its channel's permissions, or who's in its thread. A closed thread is locked
 * and archived, and an open one opened again. Without staff roles, as its type was deleted, the channel keeps the ones it has.
 * Throws if Discord refuses.
 */
export async function applyTicketAccess(
  channel: TicketChannel,
  staffRoleIds: string[] | null,
  ticket: Pick<Ticket, 'number' | 'openerId' | 'memberIds' | 'status'>,
  removed: string[] = [],
) {
  const reason = `Ticket #${ticket.number}`;
  if (channel.type === ChannelType.GuildText) {
    const members = await onServer(channel.guild, [ticket.openerId, ...ticket.memberIds]);
    await channel.permissionOverwrites.set(ticketOverwrites(channel.guild, staffRoleIds ?? currentStaffRoles(channel), ticket.status, members), reason);
    return;
  }

  if (ticket.status === 'open') {
    // An archived thread has to be opened before anything else can change in it
    if (channel.archived) await channel.setArchived(false, reason);
    if (channel.locked) await channel.setLocked(false, reason);
    await addToThread(channel, [ticket.openerId, ...ticket.memberIds]);
    for (const id of removed) {
      await channel.members.remove(id).catch((error: unknown) => logger.warn(error, `Failed to remove ${id} from the ticket thread ${channel.id}`));
    }
    return;
  }

  await channel.setLocked(true, reason);
  await channel.setArchived(true, reason);
}

/** Whether a channel is a ticket's channel, as far as its kind goes, for commands used in it. */
export const isTicketChannelKind = (channel: GuildTextBasedChannel | null): channel is TicketChannel =>
  channel?.type === ChannelType.GuildText || channel?.type === ChannelType.PrivateThread;
