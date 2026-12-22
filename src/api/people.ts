import type { Client, Guild } from 'discord.js';

import { SNOWFLAKE } from 'api/content';
import { ApiError } from 'api/error';
import type { CasePerson, PublicPerson, ServerMember } from 'api/types';

import { RecentCache } from 'utility/cache';
import { fetchMember } from 'utility/discord';

const AVATAR_SIZE = 128;
/** How many members a search by name looks for. */
const SEARCH_LIMIT = 25;

type Person = Exclude<PublicPerson, string>;

/** Who members are, or null for those who left. Kept for a while, so opening a page over and over doesn't ask Discord each time. */
const people = new RecentCache<(Person & { global: Person }) | null>(10_000, 5 * 60 * 1000);

const findPerson = (guild: Guild, userId: string) =>
  people
    .get(`${guild.id}:${userId}`, async () => {
      const member = guild.members.cache.get(userId) ?? (await fetchMember(guild, userId));
      // Thrown, so it isn't kept as someone who left
      if (member === undefined) throw new Error(`Discord couldn't be asked about ${userId}`);
      const picture = { extension: 'webp', size: AVATAR_SIZE } as const;
      return (
        member && {
          name: member.displayName,
          avatar: member.displayAvatarURL(picture),
          global: { name: member.user.displayName, avatar: member.user.displayAvatarURL(picture) },
        }
      );
    })
    .catch(() => null);

/** How someone is shown on a server's leaderboard: with their name there, unless they hid themselves or left. */
export async function describePerson(guild: Guild, userId: string, hidden: ReadonlySet<string>): Promise<PublicPerson> {
  if (hidden.has(userId)) return 'hidden';
  const person = await findPerson(guild, userId);
  return person ? { name: person.name, avatar: person.avatar } : 'left';
}

/** How someone is shown on a leaderboard of several servers: with their own name, unless they hid themselves or left all of them. */
export async function describePersonAcross(client: Client, guildIds: string[], userId: string, hidden: ReadonlySet<string>): Promise<PublicPerson> {
  if (hidden.has(userId)) return 'hidden';
  for (const guildId of guildIds) {
    const guild = client.guilds.cache.get(guildId);
    const person = guild && (await findPerson(guild, userId));
    if (person) return person.global;
  }
  return 'left';
}

/** The names of people, from the server, or else from Discord, leaving out anyone it doesn't know anymore. */
export async function peopleOf(guild: Guild, userIds: string[]): Promise<ServerMember[]> {
  const unique = [...new Set(userIds)];
  const found = await Promise.all(
    unique.map(async (id) => {
      const member = guild.members.cache.get(id) ?? (await guild.members.fetch(id).catch(() => null));
      if (member) return { id, name: member.displayName };
      const user = await guild.client.users.fetch(id).catch(() => null);
      return user ? { id, name: user.displayName } : null;
    }),
  );
  return found.filter((person) => person !== null);
}

/**
 * People with their pictures and whether they're still on the server, from the server, or else from Discord, leaving out anyone it
 * doesn't know anymore. For moderation cases, which are often about people who left or were banned.
 */
export async function membersOf(guild: Guild, userIds: string[]): Promise<CasePerson[]> {
  const picture = { extension: 'webp', size: AVATAR_SIZE } as const;
  const found = await Promise.all(
    [...new Set(userIds)].map(async (id): Promise<CasePerson | null> => {
      const member = guild.members.cache.get(id) ?? (await guild.members.fetch(id).catch(() => null));
      if (member) return { id, name: member.displayName, username: member.user.username, avatar: member.displayAvatarURL(picture), isMember: true };
      const user = await guild.client.users.fetch(id).catch(() => null);
      return user && { id, name: user.displayName, username: user.username, avatar: user.displayAvatarURL(picture), isMember: false };
    }),
  );
  return found.filter((person) => person !== null);
}

/** Who a search is about: someone's ID, or the members whose names have the text, and others the bot saw lately, like those who left. */
export async function searchPeople(guild: Guild, search: string): Promise<string[] | null> {
  if (!search) return null;
  if (SNOWFLAKE.test(search)) return [search];
  const text = search.toLowerCase();
  const members = await guild.members.search({ query: search, limit: SEARCH_LIMIT }).catch(() => null);
  if (!members) throw new ApiError('unavailable');
  const seen = guild.client.users.cache.filter((user) => [user.username, user.globalName ?? ''].some((name) => name.toLowerCase().includes(text)));
  return [...new Set([...members.keys(), ...seen.keys()])];
}
