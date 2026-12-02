import { describe, expect, test } from 'bun:test';

import { computeTicketStats, type StatsTicket } from 'utility/tickets/stats';

const HOUR = 3_600_000;
const START = new Date(Date.UTC(2026, 11, 1));
const ticket = (overrides: Partial<StatsTicket> = {}): StatsTicket => ({
  typeId: 'support',
  status: 'closed',
  priority: 'normal',
  createdAt: START,
  firstResponseAt: null,
  closedAt: null,
  claimedById: null,
  closedById: null,
  openerId: 'opener',
  rating: null,
  ...overrides,
});

describe('computeTicketStats', () => {
  test('counts open and closed tickets, and open ones with a high priority', () => {
    const stats = computeTicketStats([ticket(), ticket({ status: 'open', priority: 'high' }), ticket({ status: 'open' })]);
    expect(stats).toMatchObject({ opened: 3, open: 2, closed: 1, urgent: 1 });
  });

  test('averages response and closing times only over tickets that have them', () => {
    const stats = computeTicketStats([
      ticket({ firstResponseAt: new Date(START.getTime() + HOUR), closedAt: new Date(START.getTime() + 10 * HOUR) }),
      ticket({ firstResponseAt: new Date(START.getTime() + 3 * HOUR) }),
      ticket({ status: 'open' }),
    ]);
    expect(stats.firstResponse).toBe(2 * HOUR);
    expect(stats.timeToClose).toBe(10 * HOUR);
  });

  test('has no averages without tickets to work them out from', () => {
    expect(computeTicketStats([ticket({ status: 'open' })])).toMatchObject({ firstResponse: null, timeToClose: null, rating: null, ratings: 0 });
  });

  test('averages the ratings there are', () => {
    expect(computeTicketStats([ticket({ rating: 5 }), ticket({ rating: 4 }), ticket()])).toMatchObject({ rating: 4.5, ratings: 2 });
  });

  test('lists types by how many tickets they had, with deleted types together', () => {
    const stats = computeTicketStats([ticket({ typeId: 'report' }), ticket(), ticket({ status: 'open' }), ticket({ typeId: null })]);
    expect(stats.types).toEqual([
      { typeId: 'support', opened: 2, open: 1 },
      { typeId: 'report', opened: 1, open: 0 },
      { typeId: null, opened: 1, open: 0 },
    ]);
  });

  test('credits staff for claiming and closing, but not for closing their own ticket', () => {
    const stats = computeTicketStats([
      ticket({ claimedById: 'ash', closedById: 'ash' }),
      ticket({ claimedById: 'ash', closedById: 'opener' }),
      ticket({ closedById: 'misty' }),
    ]);
    expect(stats.staff).toEqual([
      { userId: 'ash', claimed: 2, closed: 1 },
      { userId: 'misty', claimed: 0, closed: 1 },
    ]);
  });
});
