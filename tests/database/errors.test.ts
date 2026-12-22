import { describe, expect, test } from 'bun:test';

import { loadOrMake } from 'database/errors';
import { Prisma } from 'generated/prisma/client';

const failure = (code: string) => new Prisma.PrismaClientKnownRequestError('Failed', { code, clientVersion: 'test' });

/** An upsert that fails with each of these first, and works after. */
function failing(...errors: Error[]) {
  const calls = { count: 0 };
  const upsert = () => {
    const error = errors[calls.count++];
    return error ? Promise.reject(error) : Promise.resolve('settings');
  };
  return { calls, upsert };
}

describe('loadOrMake', () => {
  test('asks once when it works', async () => {
    const { calls, upsert } = failing();
    expect(await loadOrMake(upsert)).toBe('settings');
    expect(calls.count).toBe(1);
  });

  test('asks again when another one made it in between', async () => {
    const { calls, upsert } = failing(failure('P2002'));
    expect(await loadOrMake(upsert)).toBe('settings');
    expect(calls.count).toBe(2);
  });

  test('keeps other errors, and does not ask forever', async () => {
    const other = failure('P2003');
    const { calls, upsert } = failing(other);
    expect(await loadOrMake(upsert).catch((error: unknown) => error)).toBe(other);
    expect(calls.count).toBe(1);

    const again = failure('P2002');
    expect(await loadOrMake(failing(failure('P2002'), again).upsert).catch((error: unknown) => error)).toBe(again);
  });
});
