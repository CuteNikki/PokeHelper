import { ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, subtext, TextDisplayBuilder, userMention } from 'discord.js';

import type { Ticket } from 'database/tickets';

import { formatDuration, formatNumber } from 'utility/duration';
import type { Translate } from 'utility/i18next';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { code } from 'utility/text';
import { ThemeColors } from 'utility/theme';
import { formatStars } from 'utility/tickets/rating';

/** What the stats are worked out from, of each ticket. */
export type StatsTicket = Pick<
  Ticket,
  'typeId' | 'status' | 'priority' | 'createdAt' | 'firstResponseAt' | 'closedAt' | 'claimedById' | 'closedById' | 'openerId' | 'rating'
>;

/** How many types and staff members are listed, the busiest first. */
const LISTED = 5;

export interface TicketStats {
  opened: number;
  open: number;
  closed: number;
  /** Open tickets with a high priority. */
  urgent: number;
  /** Averages in milliseconds, null without any tickets to work them out from. */
  firstResponse: number | null;
  timeToClose: number | null;
  rating: number | null;
  ratings: number;
  /** By type, the busiest first. Null is tickets whose type was deleted. */
  types: { typeId: string | null; opened: number; open: number }[];
  /** Who claimed and closed tickets, besides whoever opened them, the busiest first. */
  staff: { userId: string; claimed: number; closed: number }[];
}

const average = (values: number[]) => (values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null);

/** Work out the stats of a server's tickets. */
export function computeTicketStats(tickets: StatsTicket[]): TicketStats {
  const types = new Map<string | null, { typeId: string | null; opened: number; open: number }>();
  const staff = new Map<string, { userId: string; claimed: number; closed: number }>();
  const staffEntry = (userId: string) => staff.get(userId) ?? staff.set(userId, { userId, claimed: 0, closed: 0 }).get(userId)!;

  for (const ticket of tickets) {
    const type = types.get(ticket.typeId) ?? types.set(ticket.typeId, { typeId: ticket.typeId, opened: 0, open: 0 }).get(ticket.typeId)!;
    type.opened++;
    if (ticket.status === 'open') type.open++;
    if (ticket.claimedById) staffEntry(ticket.claimedById).claimed++;
    // Closing your own ticket isn't handling it
    if (ticket.closedById && ticket.closedById !== ticket.openerId) staffEntry(ticket.closedById).closed++;
  }

  const ratings = tickets.map((ticket) => ticket.rating).filter((rating) => rating !== null);
  return {
    opened: tickets.length,
    open: tickets.filter((ticket) => ticket.status === 'open').length,
    closed: tickets.filter((ticket) => ticket.status === 'closed').length,
    urgent: tickets.filter((ticket) => ticket.status === 'open' && ticket.priority === 'high').length,
    firstResponse: average(tickets.flatMap((ticket) => (ticket.firstResponseAt ? [ticket.firstResponseAt.getTime() - ticket.createdAt.getTime()] : []))),
    timeToClose: average(tickets.flatMap((ticket) => (ticket.closedAt ? [ticket.closedAt.getTime() - ticket.createdAt.getTime()] : []))),
    rating: average(ratings),
    ratings: ratings.length,
    types: [...types.values()].sort((a, b) => b.opened - a.opened),
    staff: [...staff.values()].sort((a, b) => b.claimed + b.closed - (a.claimed + a.closed)),
  };
}

/** The stats as a message, with the names of the types that still exist. Lists staff by mention, which mustn't ping them. */
export function renderTicketStats(stats: TicketStats, typeNames: Map<string, string>, period: string, t: Translate): ResponsePayload {
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('tickets.stats.title', { period })));

  if (stats.opened === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('tickets.stats.none')));
    return quietMessageOf(container);
  }

  const duration = (ms: number | null) => (ms === null ? t('tickets.stats.noData') : formatDuration(ms, t));
  const overview = [
    t('tickets.stats.counts', { opened: formatNumber(stats.opened, t), open: formatNumber(stats.open, t), closed: formatNumber(stats.closed, t) }),
    t('tickets.stats.times', { firstResponse: duration(stats.firstResponse), timeToClose: duration(stats.timeToClose) }),
    stats.rating === null
      ? t('tickets.stats.noRatings')
      : t('tickets.stats.rating', {
          stars: formatStars(Math.round(stats.rating)),
          rating: formatNumber(stats.rating, t, { maximumFractionDigits: 1 }),
          count: stats.ratings,
        }),
  ];
  if (stats.urgent > 0) overview.push(t('tickets.stats.urgent', { count: stats.urgent }));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(overview.join('\n')));

  const types = stats.types.slice(0, LISTED).map((type) =>
    t('tickets.stats.type', {
      name: code((type.typeId && typeNames.get(type.typeId)) ?? t('tickets.deletedType')),
      opened: formatNumber(type.opened, t),
      open: formatNumber(type.open, t),
    }),
  );
  container
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent([t('tickets.stats.types'), ...types].join('\n')));

  if (stats.staff.length > 0) {
    const staff = stats.staff.slice(0, LISTED).map((entry, index) =>
      t('tickets.stats.staffMember', {
        position: index + 1,
        user: userMention(entry.userId),
        claimed: formatNumber(entry.claimed, t),
        closed: formatNumber(entry.closed, t),
      }),
    );
    container
      .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent([t('tickets.stats.staff'), ...staff].join('\n')));
  }

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(subtext(t('tickets.stats.note'))));
  return quietMessageOf(container);
}
