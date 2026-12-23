import { type CategoryChannel, ChannelType, channelMention, ContainerBuilder, type Guild, type GuildMember, TextDisplayBuilder, userMention } from 'discord.js';

import { getTicket, type Ticket, type TicketPriority, type TicketWithType, updateTicket } from 'database/tickets';

import { DiscordLimits } from 'utility/discordLimits';
import { formatLongDuration } from 'utility/welcome/placeholders';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { KeyedQueue } from 'utility/queue';
import { logFailure, quietMessageOf, type ResponsePayload } from 'utility/response';
import { code, quote } from 'utility/text';
import { type ResponseKind, ThemeColors } from 'utility/theme';
import { isTicketStaff, ticketCategory } from 'utility/tickets/access';
import { markTicketClosed, markTicketOpen } from 'utility/tickets/cache';
import { applyTicketAccess, findTicketChannel, moveTicketChannel, type TicketChannel } from 'utility/tickets/channel';
import { postTicketLog } from 'utility/tickets/logs';
import { closedTicketButtons } from 'utility/tickets/message';
import { sendTicketRating } from 'utility/tickets/rating';
import { makeTranscript, sendTranscriptToOpener } from 'utility/tickets/transcript';

/**
 * What can be done in a ticket. Each change is saved, then shown in the ticket with who made it, so the ticket itself tells its story.
 * Whoever opened a ticket can close it, everything else is for its staff. Changes to one ticket happen one at a time.
 */

/** The most members that can be added to a ticket besides whoever opened it. */
export const MAX_TICKET_MEMBERS = 10;
/** The longest name a ticket can be given. */
export const MAX_TICKET_NAME_LENGTH = 100;
/** The longest reason for closing a ticket. */
export const MAX_CLOSE_REASON_LENGTH = 500;

const queue = new KeyedQueue();

/** What an action ended in: a message to post in the ticket, or an error only whoever tried it sees. */
export type ActionResult = { post: ResponsePayload } | { error: string };

/** Who does something in a ticket: a member, or the bot itself, like closing an inactive ticket. */
export type Actor = GuildMember | null;

/** A notice in a ticket, like who claimed it, which never pings anyone unless it's given who to ping. */
export function ticketNotice(content: string, kind: ResponseKind, ping: string[] = []): ResponsePayload {
  const container = new ContainerBuilder().setAccentColor(ThemeColors[kind]).addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
  return { ...quietMessageOf(container), allowedMentions: { users: ping } };
}

/** Run an action on a ticket as it is right now, after other actions on it are done. */
function onTicket<R>(ticketId: string, t: Translate, action: (ticket: TicketWithType) => Promise<R | { error: string }>): Promise<R | { error: string }> {
  return queue.run(ticketId, async () => {
    const ticket = await getTicket(ticketId);
    return ticket ? action(ticket) : { error: t('tickets.actions.notFound') };
  });
}

/**
 * Give the ticket's channel the access it will have, before that's saved, so a channel Discord refuses to change doesn't end up
 * out of line with the ticket. Returns the error to show if it was refused.
 */
async function changeAccess(
  channel: TicketChannel,
  ticket: TicketWithType,
  next: Pick<Ticket, 'status' | 'memberIds'>,
  t: Translate,
  removed: string[] = [],
): Promise<{ error: string } | null> {
  try {
    await applyTicketAccess(channel, ticket.type?.staffRoleIds ?? null, { ...ticket, ...next }, removed);
    return null;
  } catch (error) {
    logger.error(error, `Failed to change who can see ticket #${ticket.number} in guild ${ticket.guildId}`);
    return { error: t('tickets.actions.accessFailed') };
  }
}

/** The category a type's closed tickets move to, if it has one that's still there. */
function closedCategory(guild: Guild, ticket: TicketWithType): CategoryChannel | null {
  const category = ticket.type?.closedCategoryId ? guild.channels.cache.get(ticket.type.closedCategoryId) : null;
  return category?.type === ChannelType.GuildCategory ? category : null;
}

/** Whether a channel is where closed tickets move to. A type without a place for them has none, also for a channel outside any category. */
export const isWithClosed = (parentId: string | null, closedCategoryId: string | null) => closedCategoryId !== null && parentId === closedCategoryId;

/** Move a ticket's channel, and what to say about it in the ticket if that didn't work. Threads stay under the panel's channel. */
async function move(channel: TicketChannel, category: CategoryChannel | null, ticket: Ticket, t: Translate): Promise<string | null> {
  if (channel.type !== ChannelType.GuildText) return null;
  const problem = await moveTicketChannel(channel, category, ticket.number);
  if (!problem) return null;
  // Outside of any category there's always room, as the channel already exists
  return t(`tickets.actions.notMoved.${problem}`, {
    category: category ? channelMention(category.id) : '',
    max: DiscordLimits.channelsPerCategory,
  });
}

/** Whether someone may do staff things in a ticket. */
export const canHandle = (member: GuildMember, ticket: TicketWithType) => isTicketStaff(member, ticket.type);

/**
 * Close a ticket: the members can still read it but not write, a thread is locked, and its transcript goes to the log channel and,
 * if its type says so, to whoever opened it, who may also be asked to rate it. `post` puts the closing message in the ticket before
 * that, as nothing can be posted in a locked thread.
 */
export async function closeTicket(
  guild: Guild,
  ticketId: string,
  actor: Actor,
  reason: string | null,
  t: Translate,
  post: (payload: ResponsePayload) => Promise<unknown>,
): Promise<{ error: string } | { closed: true }> {
  return onTicket(ticketId, t, async (ticket) => {
    if (ticket.status === 'closed') return { error: t('tickets.actions.alreadyClosed') };
    if (actor && actor.id !== ticket.openerId && !canHandle(actor, ticket)) return { error: t('tickets.actions.notAllowedClose') };

    const gt = guildTranslate(guild);
    const closed = await updateTicket(ticket.id, {
      status: 'closed',
      closedAt: new Date(),
      closedById: actor?.id ?? null,
      closeReason: reason,
      warnedAt: null,
    });
    markTicketClosed(ticket.channelId);

    const by = actor ? gt('tickets.actions.closedBy', { user: userMention(actor.id) }) : gt('tickets.actions.closedInactive');
    const notice = new ContainerBuilder()
      .setAccentColor(ThemeColors.warning)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent([by, reason ? quote(reason) : null].filter((line) => line !== null).join('\n')))
      .addActionRowComponents(closedTicketButtons(gt));
    // Closed in the database by now, so the rest goes on without the message, like when the bot can't post in the channel anymore
    await post(quietMessageOf(notice)).catch((error: unknown) =>
      logger.error(error, `Failed to post the closing message of ticket #${ticket.number} in guild ${guild.id}`),
    );

    const channel = findTicketChannel(guild, ticket.channelId);
    const transcript = channel
      ? await makeTranscript(channel, closed, gt).catch((error: unknown) => {
          logger.error(error, `Failed to make the transcript of ticket #${ticket.number} in guild ${guild.id}`);
          return null;
        })
      : null;
    if (channel) {
      await applyTicketAccess(channel, ticket.type?.staffRoleIds ?? null, closed).catch((error: unknown) =>
        logger.error(error, `Failed to close the channel of ticket #${ticket.number} in guild ${guild.id}`),
      );
      const category = closedCategory(guild, ticket);
      const notMoved = category && (await move(channel, category, ticket, gt));
      if (notMoved) await channel.send(ticketNotice(notMoved, 'warning')).catch(logFailure(`Failed to say that ticket #${ticket.number} wasn't moved`));
    }

    const duration = formatLongDuration(Date.now() - ticket.createdAt.getTime(), gt);
    await postTicketLog(
      guild,
      ticket.type,
      [
        gt('tickets.logs.closed', {
          number: ticket.number,
          type: code(ticket.type?.name ?? gt('tickets.deletedType')),
          opener: userMention(ticket.openerId),
          by,
          duration,
        }),
        reason ? quote(reason) : null,
      ]
        .filter((line) => line !== null)
        .join('\n'),
      'warning',
      transcript?.files ?? [],
    );

    if (ticket.type?.dmTranscript && transcript) await sendTranscriptToOpener(guild, closed, transcript, gt);
    if (ticket.type?.rating) await sendTicketRating(guild, closed);
    return { closed: true as const };
  });
}

/** Open a closed ticket again, as long as its channel is still there. */
export function reopenTicket(guild: Guild, ticketId: string, actor: GuildMember, t: Translate): Promise<ActionResult> {
  return onTicket(ticketId, t, async (ticket) => {
    if (!canHandle(actor, ticket)) return { error: t('tickets.actions.staffOnly') };
    if (ticket.status === 'open') return { error: t('tickets.actions.alreadyOpen') };
    const channel = findTicketChannel(guild, ticket.channelId);
    if (!channel) return { error: t('tickets.actions.channelGone') };

    const refused = await changeAccess(channel, ticket, { status: 'open', memberIds: ticket.memberIds }, t);
    if (refused) return refused;
    await updateTicket(ticket.id, {
      status: 'open',
      closedAt: null,
      closedById: null,
      closeReason: null,
      lastActivityAt: new Date(),
      warnedAt: null,
    });
    markTicketOpen(ticket.channelId);

    const gt = guildTranslate(guild);
    // Back to where it was opened, unless someone moved it somewhere else themselves
    const notMoved =
      ticket.type && isWithClosed(channel.parentId, ticket.type.closedCategoryId) ? await move(channel, ticketCategory(guild, ticket.type), ticket, gt) : null;
    await postTicketLog(
      guild,
      ticket.type,
      gt('tickets.logs.reopened', { number: ticket.number, user: userMention(actor.id), channel: channel.toString() }),
      'info',
    );
    const notice = [gt('tickets.actions.reopened', { user: userMention(actor.id) }), notMoved].filter((line) => line !== null).join('\n');
    return { post: ticketNotice(notice, 'success', [ticket.openerId]) };
  });
}

/** Claim a ticket, or let go of it if it's yours. Someone else's claim isn't taken over, so it's never unclear who's on it. */
export function toggleClaim(guild: Guild, ticketId: string, actor: GuildMember, t: Translate, claim?: boolean): Promise<ActionResult> {
  return onTicket(ticketId, t, async (ticket) => {
    if (!canHandle(actor, ticket)) return { error: t('tickets.actions.staffOnly') };
    if (ticket.status === 'closed') return { error: t('tickets.actions.closed') };
    const gt = guildTranslate(guild);
    const mine = ticket.claimedById === actor.id;

    if (claim === false || (claim === undefined && mine)) {
      if (!mine)
        return { error: ticket.claimedById ? t('tickets.actions.claimedByOther', { user: userMention(ticket.claimedById) }) : t('tickets.actions.notClaimed') };
      await updateTicket(ticket.id, { claimedById: null });
      return { post: ticketNotice(gt('tickets.actions.unclaimed', { user: userMention(actor.id) }), 'info') };
    }

    if (mine) return { error: t('tickets.actions.alreadyYours') };
    if (ticket.claimedById) return { error: t('tickets.actions.claimedByOther', { user: userMention(ticket.claimedById) }) };
    await updateTicket(ticket.id, { claimedById: actor.id });
    return { post: ticketNotice(gt('tickets.actions.claimed', { user: userMention(actor.id) }), 'success') };
  });
}

/** Let someone into a ticket, who's pinged so they find it. */
export function addTicketMember(guild: Guild, ticketId: string, actor: GuildMember, userId: string, t: Translate): Promise<ActionResult> {
  return onTicket(ticketId, t, async (ticket) => {
    if (!canHandle(actor, ticket)) return { error: t('tickets.actions.staffOnly') };
    if (ticket.status === 'closed') return { error: t('tickets.actions.closed') };
    if (userId === ticket.openerId || ticket.memberIds.includes(userId)) return { error: t('tickets.actions.alreadyIn', { user: userMention(userId) }) };
    if (ticket.memberIds.length >= MAX_TICKET_MEMBERS) return { error: t('tickets.actions.full', { max: MAX_TICKET_MEMBERS }) };
    if (!guild.members.cache.has(userId) && !(await guild.members.fetch(userId).catch(() => null))) return { error: t('tickets.actions.notMember') };

    const channel = findTicketChannel(guild, ticket.channelId);
    if (!channel) return { error: t('tickets.actions.channelGone') };
    const memberIds = [...ticket.memberIds, userId];
    const refused = await changeAccess(channel, ticket, { status: ticket.status, memberIds }, t);
    if (refused) return refused;
    await updateTicket(ticket.id, { memberIds });
    const gt = guildTranslate(guild);
    return { post: ticketNotice(gt('tickets.actions.added', { user: userMention(userId), by: userMention(actor.id) }), 'info', [userId]) };
  });
}

/** Take someone back out of a ticket they were added to. Whoever opened it can't be taken out. */
export function removeTicketMember(guild: Guild, ticketId: string, actor: GuildMember, userId: string, t: Translate): Promise<ActionResult> {
  return onTicket(ticketId, t, async (ticket) => {
    if (!canHandle(actor, ticket)) return { error: t('tickets.actions.staffOnly') };
    // Like adding, as a closed thread is archived and can't be changed
    if (ticket.status === 'closed') return { error: t('tickets.actions.closed') };
    if (userId === ticket.openerId) return { error: t('tickets.actions.cantRemoveOpener') };
    if (!ticket.memberIds.includes(userId)) return { error: t('tickets.actions.notIn', { user: userMention(userId) }) };

    const channel = findTicketChannel(guild, ticket.channelId);
    if (!channel) return { error: t('tickets.actions.channelGone') };
    const memberIds = ticket.memberIds.filter((id) => id !== userId);
    const refused = await changeAccess(channel, ticket, { status: ticket.status, memberIds }, t, [userId]);
    if (refused) return refused;
    await updateTicket(ticket.id, { memberIds });
    const gt = guildTranslate(guild);
    return { post: ticketNotice(gt('tickets.actions.removed', { user: userMention(userId), by: userMention(actor.id) }), 'info') };
  });
}

/** How long a rename may take before telling whoever asked that Discord is holding it back. */
const RENAME_WAIT = 5_000;

/**
 * Rename a ticket's channel. Discord only allows renaming a channel twice in 10 minutes, after which the rename waits, so the answer
 * doesn't wait for it.
 */
export function renameTicket(guild: Guild, ticketId: string, actor: GuildMember, name: string, t: Translate): Promise<ActionResult> {
  return onTicket(ticketId, t, async (ticket) => {
    if (!canHandle(actor, ticket)) return { error: t('tickets.actions.staffOnly') };
    const channel = findTicketChannel(guild, ticket.channelId);
    if (!channel) return { error: t('tickets.actions.channelGone') };

    const gt = guildTranslate(guild);
    const rename = channel.setName(name, `Ticket #${ticket.number}`).then(() => true);
    const done = await Promise.race([rename, new Promise<false>((resolve) => setTimeout(() => resolve(false), RENAME_WAIT))]).catch((error: unknown) => {
      logger.warn(error, `Failed to rename ticket #${ticket.number} in guild ${guild.id}`);
      return null;
    });
    if (done === null) return { error: t('tickets.actions.renameFailed') };
    if (!done) rename.catch((error: unknown) => logger.warn(error, `Failed to rename ticket #${ticket.number} in guild ${guild.id}`));
    const notice = gt(done ? 'tickets.actions.renamed' : 'tickets.actions.renameLater', { name: code(name), user: userMention(actor.id) });
    return { post: ticketNotice(notice, 'info') };
  });
}

/** Set how urgent a ticket is, which its log and the stats show. */
export function setTicketPriority(guild: Guild, ticketId: string, actor: GuildMember, priority: TicketPriority, t: Translate): Promise<ActionResult> {
  return onTicket(ticketId, t, async (ticket) => {
    if (!canHandle(actor, ticket)) return { error: t('tickets.actions.staffOnly') };
    if (ticket.priority === priority) return { error: t('tickets.actions.samePriority') };
    await updateTicket(ticket.id, { priority });
    const gt = guildTranslate(guild);
    const kind: ResponseKind = priority === 'high' ? 'error' : priority === 'low' ? 'info' : 'success';
    return { post: ticketNotice(gt('tickets.actions.priority', { priority: gt(`tickets.priority.${priority}`), user: userMention(actor.id) }), kind) };
  });
}

/** Delete a closed ticket's channel. The ticket is kept, without a channel, for the stats. */
export function deleteTicketChannel(guild: Guild, ticketId: string, actor: GuildMember, t: Translate): Promise<ActionResult> {
  return onTicket(ticketId, t, async (ticket) => {
    if (!canHandle(actor, ticket)) return { error: t('tickets.actions.staffOnly') };
    if (ticket.status === 'open') return { error: t('tickets.actions.closeFirst') };
    const channel = findTicketChannel(guild, ticket.channelId);
    if (!channel) return { error: t('tickets.actions.channelGone') };

    await channel.delete(`Ticket #${ticket.number} deleted by ${actor.user.username}`);
    const gt = guildTranslate(guild);
    await postTicketLog(guild, ticket.type, gt('tickets.logs.deleted', { number: ticket.number, user: userMention(actor.id) }), 'error');
    return { post: ticketNotice(t('tickets.actions.deleted'), 'success') };
  });
}
