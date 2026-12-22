import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { getPublicInsights } from 'api/insights';

import * as usage from 'database/usage';

const FIRST_DAY = new Date('2026-12-19T00:00:00Z');

/** Everything the database is asked for, with what happens on servers too, like messages and joins. */
function mockUsage() {
  return {
    byStretch: spyOn(usage, 'countByStretch').mockImplementation(((_from: string, _guildId: string | null, since: Date) =>
      Promise.resolve([
        { at: since, kind: 'command', count: 5 },
        { at: since, kind: 'button', count: 3 },
        { at: since, kind: 'message', count: 900 },
        { at: since, kind: 'join', count: 7 },
      ])) as unknown as typeof usage.countByStretch),
    byKind: spyOn(usage, 'countByKind').mockImplementation((() =>
      Promise.resolve([
        { kind: 'command', count: 20 },
        { kind: 'modal', count: 4 },
        { kind: 'message', count: 8000 },
      ])) as unknown as typeof usage.countByKind),
    byName: spyOn(usage, 'countByName').mockImplementation((() =>
      Promise.resolve([
        { name: 'pokedex', count: 4 },
        { name: 'dev reload', count: 2 },
        { name: 'dev', count: 1 },
        { name: 'device', count: 1 },
      ])) as unknown as typeof usage.countByName),
    firstDay: spyOn(usage, 'firstUsageDay').mockResolvedValue(FIRST_DAY),
  };
}

let spies: ReturnType<typeof mockUsage>;
beforeEach(() => {
  spies = mockUsage();
});
afterEach(() => Object.values(spies).forEach((spy) => spy.mockRestore()));

// The answers are kept for a minute, so every test asks for a range of its own
describe('getPublicInsights', () => {
  test("tells what's done with the bot, but not what happens on servers", async () => {
    const answer = await getPublicInsights('day');
    expect(answer.stretches).toHaveLength(24);
    expect(answer.stretches[0]).toEqual({ start: expect.any(Number) as number, commands: 5, components: 3 });
    expect(answer.totals).toEqual({ commands: 5, components: 3 });
    expect(answer.previous).toEqual({ commands: 20, components: 4 });
    expect(answer.allTime).toEqual({ commands: 20, components: 4 });
    expect(answer.since).toBe(FIRST_DAY.getTime());
  });

  test("leaves out the developers' command, but not ones that only start like it", async () => {
    const { commands, features } = await getPublicInsights('month');
    expect(commands.map(({ name }) => name)).toEqual(['pokedex', 'device']);
    expect(features.map(({ name }) => name)).toEqual(['pokedex', 'device']);
  });

  test('counts again only after a while, or when it failed', async () => {
    const { byStretch } = spies;
    byStretch.mockImplementationOnce((() => Promise.reject(new Error('down'))) as never);
    const failed = await getPublicInsights('year').catch((error: unknown) => error);
    expect(failed).toBeInstanceOf(Error);
    const answer = await getPublicInsights('year');
    const asked = byStretch.mock.calls.length;
    expect(await getPublicInsights('year')).toBe(answer);
    expect(byStretch.mock.calls.length).toBe(asked);
  });
});
