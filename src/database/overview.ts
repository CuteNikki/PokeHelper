import { prisma } from 'database/index';

/** What of a server is waiting for its staff: suggestions to answer, tickets to claim and giveaways to start. */
export async function getWaitingCounts(guildId: string) {
  const unclaimed = { guildId, status: 'open', claimedById: null } as const;
  const [pendingSuggestions, unclaimedTickets, oldestTicket, giveawayDrafts] = await prisma.$transaction([
    prisma.suggestion.count({ where: { guildId, status: 'pending' } }),
    prisma.ticket.count({ where: unclaimed }),
    prisma.ticket.findFirst({ where: unclaimed, orderBy: { createdAt: 'asc' }, select: { channelId: true } }),
    prisma.giveaway.count({ where: { guildId, status: 'draft' } }),
  ]);
  return { pendingSuggestions, unclaimedTickets, oldestTicketChannelId: oldestTicket?.channelId ?? null, giveawayDrafts };
}
