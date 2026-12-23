import type { Client } from 'discord.js';

import type { AdminPerson } from 'api/types';

/** How big their pictures are asked for, twice the size they're shown in, for sharp screens. */
const AVATAR_SIZE = 64;

/** The users with some IDs, each once, without those Discord doesn't know anymore. */
export async function peopleOf(client: Client<true>, ids: (string | null)[]): Promise<AdminPerson[]> {
  const known = new Set(ids.filter((id) => id !== null));
  const users = await Promise.all([...known].map((id) => client.users.fetch(id).catch(() => null)));
  return users.flatMap((user) =>
    user ? [{ id: user.id, username: user.username, name: user.displayName, avatar: user.displayAvatarURL({ size: AVATAR_SIZE }) }] : [],
  );
}

/** What's typed in a search, and whose names have it, as users' names aren't stored, so they're only found among those the bot knows. */
export function searchFor(client: Client, typed: string | null, max: number) {
  const text = (typed ?? '').trim().slice(0, max);
  if (!text) return null;
  const query = text.toLowerCase();
  const isFound = (name: string) => name.toLowerCase().includes(query);
  return { text, userIds: client.users.cache.filter((user) => isFound(user.username) || isFound(user.displayName)).map(({ id }) => id) };
}
