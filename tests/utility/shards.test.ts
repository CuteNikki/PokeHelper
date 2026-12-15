import { describe, expect, test } from 'bun:test';
import type { Client } from 'discord.js';

import { ownsGlobalWork, ownsGuild } from 'utility/shards';

const processWith = (shards: number[], shardCount: number) =>
  ({ ws: { shards: new Map(shards.map((id) => [id, {}])) }, options: { shardCount } }) as unknown as Client;
/** IDs of servers made one after the other, on different shards. */
const guildIds = Array.from({ length: 50 }, (_, index) => String((BigInt(297_000_000_000 + index) << 22n) + 5n));

describe('ownsGuild', () => {
  test('is always true for the only process', () => {
    expect(guildIds.every((id) => ownsGuild(processWith([0], 1), id))).toBe(true);
    expect(guildIds.every((id) => ownsGuild(processWith([0, 1, 2], 3), id))).toBe(true);
  });

  test('gives every server to exactly one of several processes', () => {
    const processes = [processWith([0, 1], 5), processWith([2, 3], 5), processWith([4], 5)];
    for (const id of guildIds) expect(processes.filter((client) => ownsGuild(client, id))).toHaveLength(1);
  });

  test("goes by Discord's formula", () => {
    const id = String(7n << 22n);
    expect(ownsGuild(processWith([3], 4), id)).toBe(true);
    expect(ownsGuild(processWith([0, 1, 2], 4), id)).toBe(false);
  });
});

test('work that belongs to no server is done by the process with the first shard', () => {
  expect(ownsGlobalWork(processWith([0, 1], 4))).toBe(true);
  expect(ownsGlobalWork(processWith([2, 3], 4))).toBe(false);
});
