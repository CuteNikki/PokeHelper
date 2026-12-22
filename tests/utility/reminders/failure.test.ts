import { expect, test } from 'bun:test';
import { DiscordAPIError } from 'discord.js';

import { DAY, MINUTE } from 'utility/duration';
import { afterFailure, failureOf } from 'utility/reminders/failure';

const now = new Date('2026-12-24T17:00:00Z');
const ago = (time: number) => new Date(now.getTime() - time);
const refused = { reason: 'Missing Access', temporary: false };
const down = { reason: 'Service Unavailable', temporary: true };
const once = { repeat: null, retries: 0, failingSince: null };
const daily = { repeat: 'daily' as const, retries: 0, failingSince: null };

const apiError = (status: number) => new DiscordAPIError({ message: 'No', code: 50001 }, 50001, status, 'POST', 'https://discord.com', {});

test('only Discord saying no is for good', () => {
  expect(failureOf(apiError(403)).temporary).toBe(false);
  expect(failureOf(apiError(503)).temporary).toBe(true);
  expect(failureOf(new Error('The socket was closed'))).toEqual({ reason: 'The socket was closed', temporary: true });
});

test('a temporary problem either way is tried again, later each time, until it is given up on', () => {
  expect(afterFailure(once, [refused, down], now)).toEqual({ action: 'retry', at: new Date(now.getTime() + MINUTE) });
  expect(afterFailure({ ...daily, retries: 1 }, [down, down], now)).toEqual({ action: 'retry', at: new Date(now.getTime() + 5 * MINUTE) });
  expect(afterFailure({ ...once, retries: 4 }, [down, down], now)).toEqual({ action: 'skip', startsFailing: false });
  // Also not a reason to delete it
  expect(afterFailure({ ...daily, retries: 4, failingSince: ago(40 * DAY) }, [refused, down], now)).toEqual({ action: 'skip', startsFailing: false });
});

test('a refused one is not tried again', () => {
  expect(afterFailure(once, [refused, refused], now)).toEqual({ action: 'skip', startsFailing: false });
  expect(afterFailure(daily, [refused, refused], now)).toEqual({ action: 'skip', startsFailing: true });
});

test('a repeating one is deleted once it failed for 30 days', () => {
  expect(afterFailure({ ...daily, failingSince: ago(29 * DAY) }, [refused, refused], now)).toEqual({ action: 'skip', startsFailing: false });
  expect(afterFailure({ ...daily, failingSince: ago(30 * DAY) }, [refused, refused], now)).toEqual({ action: 'delete' });
});
