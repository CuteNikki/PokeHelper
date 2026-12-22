import { type Client, time, TimestampStyles, userMention } from 'discord.js';

import { closeDeletedTicket, getInactiveTickets, type TicketWithType, updateTicket } from 'database/tickets';

import { HOUR } from 'utility/duration';
import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { closeTicket, ticketNotice } from 'utility/tickets/actions';
import { markTicketClosed } from 'utility/tickets/cache';
import { findTicketChannel } from 'utility/tickets/channel';

/** How much of a type's time a ticket gets after the warning, like 6 hours of 24, so there's time to answer it. */
const WARNING_SHARE = 0.25;
/** Tickets inactive for less than this are never close to being closed, as the shortest time is 12 hours. */
export const SHORTEST_WARNING = 9 * HOUR;

/**
 * What's due for a ticket nobody wrote in for a while: a warning, with when it'll close, closing it, or nothing yet. It's only closed
 * once it was warned for the whole warning time, also when the warning came late, like after the bot was offline.
 */
export function autoCloseStep(
  ticket: Pick<TicketWithType, 'lastActivityAt' | 'warnedAt'>,
  hours: number,
  now: number,
): { step: 'warn'; closesAt: Date } | { step: 'close' } | null {
  const closeAfter = hours * HOUR;
  const warning = closeAfter * WARNING_SHARE;
  const closeAt = ticket.lastActivityAt.getTime() + closeAfter;
  if (ticket.warnedAt) return now >= closeAt && now - ticket.warnedAt.getTime() >= warning ? { step: 'close' } : null;
  return now >= closeAt - warning ? { step: 'warn', closesAt: new Date(Math.max(closeAt, now + warning)) } : null;
}

/**
 * Warn about tickets nobody wrote in for most of their type's time, and close those still quiet once it's up. A ticket is never closed
 * without having been warned for its whole warning time first, also when the bot was offline when the warning was due.
 */
export async function runTicketAutoCloseJob(client: Client<true>) {
  const now = Date.now();
  for (const ticket of await getInactiveTickets(new Date(now - SHORTEST_WARNING))) {
    const hours = ticket.type?.autoCloseHours;
    const guild = client.guilds.cache.get(ticket.guildId);
    if (!hours || !guild) continue;
    const channel = findTicketChannel(guild, ticket.channelId);
    if (!channel) {
      markTicketClosed(ticket.channelId);
      await closeDeletedTicket(ticket.channelId);
      continue;
    }

    const due = autoCloseStep(ticket, hours, now);
    if (!due) continue;
    const t = guildTranslate(guild);
    try {
      if (due.step === 'close') {
        await closeTicket(guild, ticket.id, null, null, t, (payload) => channel.send(payload));
      } else {
        const warning = t('tickets.autoClose.warning', { user: userMention(ticket.openerId), time: time(due.closesAt, TimestampStyles.RelativeTime) });
        await channel.send(ticketNotice(warning, 'warning', [ticket.openerId]));
        await updateTicket(ticket.id, { warnedAt: new Date(now) });
      }
    } catch (error) {
      logger.error(error, `Failed to close the inactive ticket #${ticket.number} in guild ${guild.id}`);
    }
  }
}
