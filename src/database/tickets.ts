import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';
import { withJson } from 'database/json';

import type { SlotContent } from 'api/types';

import type { Prisma, Ticket, TicketMode, TicketPriority, TicketStatus, TicketType } from 'generated/prisma/client';
import { recordChange } from 'utility/history';

export type { Ticket, TicketMode, TicketPriority, TicketStatus, TicketType };

// Types are listed in the order of their buttons. Two added in the same moment can have the same position
const withTypes = { types: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] } } satisfies Prisma.TicketPanelInclude;
const withPanel = { panel: true } as const;
const withType = { type: { include: withPanel } } as const;

export type TicketPanel = NonNullable<Awaited<ReturnType<typeof getTicketPanel>>>;
export type TicketTypeWithPanel = NonNullable<Awaited<ReturnType<typeof getTicketType>>>;
export type TicketWithType = NonNullable<Awaited<ReturnType<typeof getTicketByChannel>>>;

/** What was asked when a ticket was opened, with what was answered. */
export interface TicketAnswer {
  question: string;
  answer: string;
}

/** The answers of a ticket, which are saved as JSON. Anything that isn't a list of answers is none. */
export function ticketAnswers(ticket: Pick<Ticket, 'answers'>): TicketAnswer[] {
  if (!Array.isArray(ticket.answers)) return [];
  return ticket.answers.filter(
    (entry): entry is TicketAnswer & Prisma.JsonObject =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as Prisma.JsonObject).question === 'string' &&
      typeof (entry as Prisma.JsonObject).answer === 'string',
  );
}

// Panels

export const getTicketPanel = async (id: string) => prisma.ticketPanel.findUnique({ where: { id }, include: withTypes });

export const getTicketPanelByMessageId = async (messageId: string) => prisma.ticketPanel.findFirst({ where: { messageId }, include: withTypes });

export const getTicketPanels = async (guildId: string) =>
  prisma.ticketPanel.findMany({ where: { guildId }, include: withTypes, orderBy: { createdAt: 'asc' } });

export const countTicketPanels = async (guildId: string) => prisma.ticketPanel.count({ where: { guildId } });

export async function createTicketPanel(guildId: string, channelId: string, name: string) {
  await ensureGuild(guildId);
  const panel = await prisma.ticketPanel.create({ data: { guildId, channelId, name }, include: withTypes });
  recordChange({ guildId, area: 'tickets', action: 'created', item: name });
  return panel;
}

export const updateTicketPanel = async (
  id: string,
  data: Partial<Pick<TicketPanel, 'channelId' | 'messageId' | 'name' | 'useSelect' | 'enabled'> & { message: SlotContent }>,
) => prisma.ticketPanel.update({ where: { id }, data: withJson(data), include: withTypes });

/** What can be changed of a panel all at once. Its message is moved and posted on its own. */
export type TicketPanelChanges = Pick<TicketPanel, 'name' | 'useSelect' | 'enabled'> & {
  message: SlotContent;
  /** All of its types, in their new order. */
  typeIds: string[];
};

/**
 * Save all settings of a panel at once, unless they were changed since they were loaded.
 * @param isCurrent Whether the saved panel is still the one that was loaded.
 * @returns Whether it was saved.
 */
export const saveTicketPanel = async (id: string, { typeIds, ...columns }: TicketPanelChanges, isCurrent: (panel: TicketPanel) => boolean) =>
  prisma.$transaction(async (tx) => {
    // One at a time, so two pages can't both find the panel unchanged
    await tx.$queryRaw`SELECT 1 FROM "TicketPanel" WHERE "id" = ${id} FOR UPDATE`;
    const before = await tx.ticketPanel.findUnique({ where: { id }, include: withTypes });
    if (!before || !isCurrent(before)) return false;

    await tx.ticketPanel.update({ where: { id }, data: withJson(columns) });
    for (const [position, typeId] of typeIds.entries()) {
      await tx.ticketType.updateMany({ where: { id: typeId, panelId: id, position: { not: position } }, data: { position } });
    }
    return true;
  });

/** Delete a panel with its types. Their tickets stay, without a type, so they still count in the stats. */
export async function deleteTicketPanel(id: string) {
  const panel = await prisma.ticketPanel.delete({ where: { id } });
  recordChange({ guildId: panel.guildId, area: 'tickets', action: 'deleted', item: panel.name });
  return panel;
}

/** Forget the posts of panels whose messages were deleted, so their settings say they aren't posted. */
export const forgetTicketPanelMessages = async (messageIds: string[]) =>
  prisma.ticketPanel.updateMany({ where: { messageId: { in: messageIds } }, data: { messageId: null } });

// Types

export const getTicketType = async (id: string) => prisma.ticketType.findUnique({ where: { id }, include: withPanel });

export const countTicketTypes = async (panelId: string) => prisma.ticketType.count({ where: { panelId } });

/** Add a type after the panel's others. */
export async function createTicketType(panel: Pick<TicketPanel, 'id' | 'guildId'>, name: string) {
  const { _max } = await prisma.ticketType.aggregate({ where: { panelId: panel.id }, _max: { position: true } });
  const position = _max.position === null ? 0 : _max.position + 1;
  const type = await prisma.ticketType.create({ data: { guildId: panel.guildId, panelId: panel.id, position, name }, include: withPanel });
  recordChange({ guildId: panel.guildId, area: 'ticket-types', action: 'created', item: name });
  return type;
}

/** What can be changed of a type. Its position is the panel's to change. */
export type TicketTypeChanges = Omit<TicketType, 'id' | 'guildId' | 'panelId' | 'position' | 'message' | 'createdAt' | 'updatedAt'> & {
  message: SlotContent;
};

export const updateTicketType = async (id: string, data: Partial<TicketTypeChanges>) =>
  prisma.ticketType.update({ where: { id }, data: withJson(data), include: withPanel });

/** Save all settings of a type at once, unless they were changed since they were loaded, like {@link saveTicketPanel}. */
export const saveTicketType = async (id: string, data: TicketTypeChanges, isCurrent: (type: TicketTypeWithPanel) => boolean) =>
  prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "TicketType" WHERE "id" = ${id} FOR UPDATE`;
    const before = await tx.ticketType.findUnique({ where: { id }, include: withPanel });
    if (!before || !isCurrent(before)) return false;
    await tx.ticketType.update({ where: { id }, data: withJson(data) });
    return true;
  });

export async function deleteTicketType(id: string) {
  const type = await prisma.ticketType.delete({ where: { id } });
  recordChange({ guildId: type.guildId, area: 'ticket-types', action: 'deleted', item: type.name });
  return type;
}

/** Take a deleted role out of the staff of every type of a server. */
export async function removeRoleFromTicketTypes(guildId: string, roleId: string) {
  const types = await prisma.ticketType.findMany({ where: { guildId, staffRoleIds: { has: roleId } }, select: { id: true, staffRoleIds: true } });
  await prisma.$transaction(
    types.map((type) => prisma.ticketType.update({ where: { id: type.id }, data: { staffRoleIds: type.staffRoleIds.filter((id) => id !== roleId) } })),
  );
}

/**
 * Take a deleted emoji off the types of a server, as Discord doesn't take buttons with it anymore.
 * @param isDeleted Whether an emoji, as it's saved, is the deleted one.
 * @returns The IDs of the panels that had it.
 */
export async function clearTicketTypeEmoji(guildId: string, isDeleted: (emoji: string) => boolean): Promise<string[]> {
  const types = (await prisma.ticketType.findMany({ where: { guildId, emoji: { not: null } } })).filter((type) => type.emoji && isDeleted(type.emoji));
  if (types.length === 0) return [];
  await prisma.ticketType.updateMany({ where: { id: { in: types.map((type) => type.id) } }, data: { emoji: null } });
  return [...new Set(types.map((type) => type.panelId))];
}

// Tickets

/** Take the next ticket number of a server. A number is never given out twice, also when opening the ticket fails after. */
export async function takeTicketNumber(guildId: string): Promise<number> {
  await ensureGuild(guildId);
  const { ticketCount } = await prisma.guild.update({ where: { guildId }, data: { ticketCount: { increment: 1 } }, select: { ticketCount: true } });
  return ticketCount;
}

export const createTicket = async (data: Pick<Ticket, 'guildId' | 'typeId' | 'number' | 'channelId' | 'openerId'> & { answers: TicketAnswer[] }) =>
  prisma.ticket.create({ data: { ...data, answers: data.answers as unknown as Prisma.InputJsonValue }, include: withType });

export const getTicket = async (id: string) => prisma.ticket.findUnique({ where: { id }, include: withType });

export const getTicketByChannel = async (channelId: string) => prisma.ticket.findUnique({ where: { channelId }, include: withType });

/** How many tickets of a type someone has open. */
export const countOpenTickets = async (typeId: string, openerId: string) => prisma.ticket.count({ where: { typeId, openerId, status: 'open' } });

export const updateTicket = async (id: string, data: Prisma.TicketUpdateInput) => prisma.ticket.update({ where: { id }, data, include: withType });

/** Save the rating of a ticket, unless it already has one. Returns whether it was saved. */
export const rateTicket = async (id: string, rating: number) => (await prisma.ticket.updateMany({ where: { id, rating: null }, data: { rating } })).count > 0;

/** The channels of all open tickets, to tell ticket messages apart without asking the database for every message. */
export const getOpenTicketChannelIds = async () =>
  (await prisma.ticket.findMany({ where: { status: 'open' }, select: { channelId: true } })).map((ticket) => ticket.channelId);

/** Note a message in a ticket: its activity, which takes back a warning, and the first response if it's by someone else than whoever opened it. */
export async function recordTicketActivity(channelId: string, authorId: string, at: Date) {
  await prisma.ticket.updateMany({ where: { channelId, status: 'open' }, data: { lastActivityAt: at, warnedAt: null } });
  await prisma.ticket.updateMany({ where: { channelId, status: 'open', firstResponseAt: null, openerId: { not: authorId } }, data: { firstResponseAt: at } });
}

/** Open tickets of types that close inactive ones, which haven't had a message since the given time, with their types. */
export const getInactiveTickets = async (since: Date) =>
  prisma.ticket.findMany({ where: { status: 'open', lastActivityAt: { lt: since }, type: { autoCloseHours: { not: null } } }, include: withType });

/** Close a ticket whose channel was deleted, which can't be reopened anymore. */
export const closeDeletedTicket = async (channelId: string) =>
  prisma.ticket.updateMany({ where: { channelId, status: 'open' }, data: { status: 'closed', closedAt: new Date() } });

/** The names of a server's types, for the stats. */
export const getTicketTypeNames = async (guildId: string) =>
  new Map((await prisma.ticketType.findMany({ where: { guildId }, select: { id: true, name: true } })).map((type) => [type.id, type.name]));

/** Tickets of a server since a time, for the stats. */
export const getTicketsSince = async (guildId: string, since: Date | null) =>
  prisma.ticket.findMany({
    where: { guildId, ...(since && { createdAt: { gte: since } }) },
    select: {
      typeId: true,
      status: true,
      priority: true,
      createdAt: true,
      firstResponseAt: true,
      closedAt: true,
      claimedById: true,
      closedById: true,
      openerId: true,
      rating: true,
    },
  });
