import { describe, expect, test } from 'bun:test';
import { DiscordAPIError, type Guild, type GuildMember } from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';
import { cancelJob, getJob, getRunningJob, startJob } from 'utility/roleTools/job';
import { pickMembers } from 'utility/roleTools/random';
import { BACK_OUT_ID, cancelId, findMembers, parseRoleToolsId, refreshId, type RoleChange, startId } from 'utility/roleTools/targets';

const EVERYONE = '1240000000000000001';
const ROLE = '1240000000000000002';
const OTHER = '1240000000000000003';
const USER = { id: '1240000000000000009', username: 'alex' };

interface FakeMember {
  id: string;
  bot?: boolean;
  pending?: boolean;
  roles?: string[];
}

/** discord.js's collections have map and filter, which plain maps don't. */
class Cache<T> extends Map<string, T> {
  filter(keep: (value: T) => boolean) {
    return new Cache([...this].filter(([, value]) => keep(value)));
  }
  map<R>(to: (value: T) => R) {
    return [...this.values()].map(to);
  }
}

/** A server with what the role tools look at. `onChange` is asked before each role is given or taken, and can throw like Discord. */
function server(
  id: string,
  members: FakeMember[],
  onChange: (memberId: string) => void | Promise<void> = () => undefined,
  options: { position?: number; dangerous?: boolean } = {},
) {
  const role = { id: ROLE, managed: false, position: options.position ?? 1, permissions: { any: () => options.dangerous ?? false } };
  const cache = new Cache<GuildMember>();
  for (const { id: memberId, bot = false, pending = false, roles = [] } of members) {
    const has = new Set([EVERYONE, ...roles]);
    const change = (apply: () => void) => async () => {
      await onChange(memberId);
      apply();
    };
    cache.set(memberId, {
      id: memberId,
      pending,
      user: { bot },
      roles: { cache: has, add: change(() => has.add(ROLE)), remove: change(() => has.delete(ROLE)) },
    } as unknown as GuildMember);
  }
  const me = { permissions: { has: () => true }, roles: { highest: { position: 5 } } };
  const guild = { id, preferredLocale: 'en-US', roles: { cache: new Map([[ROLE, role]]) }, members: { me, cache } } as unknown as Guild;
  return { guild, role, holders: () => cache.filter((member) => member.roles.cache.has(ROLE)).map((member) => member.id) };
}

const change = (options: Partial<RoleChange> = {}): RoleChange => ({ action: 'give', roleId: ROLE, target: 'everyone', withRoleId: null, ...options });

const MEMBERS: FakeMember[] = [
  { id: 'none' },
  { id: 'holder', roles: [ROLE] },
  { id: 'other', roles: [OTHER] },
  { id: 'both', roles: [ROLE, OTHER] },
  { id: 'bot', bot: true },
  { id: 'otherBot', bot: true, roles: [OTHER] },
  { id: 'pending', pending: true },
];

describe('who a change is about', () => {
  const { guild } = server('targets', MEMBERS);
  const found = (options: Partial<RoleChange>) => findMembers(guild, change(options));

  test('giving leaves out who has it, and who has to accept the rules', () => {
    expect(found({})).toEqual(['none', 'other', 'bot', 'otherBot']);
    expect(found({ target: 'humans' })).toEqual(['none', 'other']);
    expect(found({ target: 'bots' })).toEqual(['bot', 'otherBot']);
    expect(found({ target: 'none' })).toEqual(['none', 'bot']);
  });

  test('taking only finds who has it', () => {
    expect(found({ action: 'take' })).toEqual(['holder', 'both']);
    expect(found({ action: 'take', target: 'bots' })).toEqual([]);
    expect(found({ action: 'take', target: 'role', withRoleId: OTHER })).toEqual(['both']);
  });

  test('another role narrows down every choice, and is needed for members with a role', () => {
    expect(found({ target: 'role', withRoleId: OTHER })).toEqual(['other', 'otherBot']);
    expect(found({ target: 'humans', withRoleId: OTHER })).toEqual(['other']);
    expect(found({ target: 'role' })).toEqual([]);
  });
});

describe('custom IDs', () => {
  test('carry the whole change and fit in', () => {
    for (const each of [change(), change({ action: 'take', target: 'everyone', withRoleId: OTHER })]) {
      const id = startId(each);
      expect(id.length).toBeLessThanOrEqual(DiscordLimits.customIdLength);
      expect(parseRoleToolsId(id)).toEqual({ kind: 'start', change: each });
    }
    expect(parseRoleToolsId(BACK_OUT_ID)).toEqual({ kind: 'back' });
    expect(parseRoleToolsId(cancelId('abc'))).toEqual({ kind: 'cancel', jobId: 'abc' });
    expect(parseRoleToolsId(refreshId('abc'))).toEqual({ kind: 'refresh', jobId: 'abc' });
  });

  test("aren't anything else", () => {
    for (const id of [
      'roletools:start:explode:1:everyone:-',
      `roletools:start:give:${ROLE}:nobody:-`,
      `roletools:start:give:${ROLE}:everyone:x`,
      'roletools:cancel',
      'other:back',
    ])
      expect(parseRoleToolsId(id)).toBeNull();
  });
});

describe('jobs', () => {
  const start = (guild: Guild, options: Partial<RoleChange> = {}) => startJob(guild, change(options), findMembers(guild, change(options)), USER);

  test('give the role to everyone found', async () => {
    const { guild, holders } = server('gives', MEMBERS);
    const job = start(guild);
    expect(getRunningJob('gives')).toBe(job);
    await job.finished;
    expect(job).toMatchObject({ status: 'done', total: 4, handled: 4, changed: 4, failed: 0 });
    expect(holders()).toEqual(MEMBERS.map(({ id }) => id).filter((id) => id !== 'pending'));
    // Not running anymore, but still there for its message
    expect(getRunningJob('gives')).toBeNull();
    expect(getJob('gives', job.id)).toBe(job);
  });

  test('take the role away', async () => {
    const { guild, holders } = server('takes', MEMBERS);
    await start(guild, { action: 'take' }).finished;
    expect(holders()).toEqual([]);
  });

  test('stop when cancelled, and keep what was done', async () => {
    const { guild, holders } = server('cancels', MEMBERS, (id) => {
      if (id === 'none') cancelJob(getRunningJob('cancels')!);
    });
    const job = start(guild);
    await job.finished;
    expect(job).toMatchObject({ status: 'cancelled', total: 4, changed: 1 });
    expect(holders()).toEqual(['none', 'holder', 'both']);
  });

  test('a cancelled job still counts as running until the change it was making is done', async () => {
    const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
    const { guild } = server('settles', MEMBERS, () => answered);
    const job = start(guild);
    cancelJob(job);
    // Discord hasn't answered yet, so another job could undo or redo the same member's role
    expect(getRunningJob('settles')).toBe(job);
    answer();
    await job.finished;
    expect(getRunningJob('settles')).toBeNull();
  });

  test('go on after a member it fails for, and skip who left', async () => {
    const left = new DiscordAPIError({ code: 10_007, message: 'Unknown Member' }, 10_007, 404, 'PUT', '', {});
    const { guild } = server('fails', MEMBERS, (id) => {
      if (id === 'none') throw new Error('nope');
      if (id === 'other') throw left;
    });
    const job = start(guild);
    await job.finished;
    expect(job).toMatchObject({ status: 'done', handled: 4, changed: 2, failed: 1 });
  });

  test('stop when it keeps failing', async () => {
    const many = Array.from({ length: 30 }, (_, index) => ({ id: `m${index}` }));
    const { guild } = server('refuses', many, () => Promise.reject(new Error('nope')));
    const job = start(guild);
    await job.finished;
    expect(job).toMatchObject({ status: 'stopped', stopReason: 'refused', failed: 10, handled: 10 });
  });

  test('stop when the role moves above the bot', async () => {
    const { guild, role } = server('moves', MEMBERS, () => {
      role.position = 9;
    });
    const job = start(guild);
    await job.finished;
    expect(job).toMatchObject({ status: 'stopped', stopReason: 'tooHigh', changed: 1 });
  });

  test("don't hand out moderator roles, but take them away", async () => {
    const give = start(server('power', MEMBERS, undefined, { dangerous: true }).guild);
    await give.finished;
    expect(give).toMatchObject({ status: 'stopped', stopReason: 'dangerous', changed: 0 });
    const take = start(server('power', MEMBERS, undefined, { dangerous: true }).guild, { action: 'take' });
    await take.finished;
    expect(take).toMatchObject({ status: 'done', changed: 2 });
  });
});

describe('picking at random', () => {
  const { guild } = server('random', MEMBERS);

  test('only picks humans with the role, nobody twice', () => {
    const { picked, candidates } = pickMembers(guild, OTHER, 25);
    expect(candidates).toBe(2);
    expect(picked.toSorted()).toEqual(['both', 'other']);
  });

  test('picks from everyone, as many as asked', () => {
    const { picked, candidates } = pickMembers(guild, EVERYONE, 3);
    expect(candidates).toBe(5);
    expect(new Set(picked).size).toBe(3);
  });
});
