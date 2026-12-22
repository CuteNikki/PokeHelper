import type { Client } from 'discord.js';

import { publicSummaryOf } from 'api/servers';
import type { PublicServer, PublicServersAnswer } from 'api/types';

import { getPublicCountings } from 'database/countingStats';
import { getLeaderboardAddresses } from 'database/guild';
import { getPublicLevelingGuildIds } from 'database/leveling';

/** How many servers a search answers with at most. */
const SHOWN = 20;
/** The longest a server's name can be on Discord, so searching for more finds nothing anyway. */
const MAX_SEARCH = 100;

/** Lowercase and without accents, so `pokemon` finds a Pokémon server. */
const simple = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** How well a name fits: it starts with what's searched, a word in it does, it's anywhere in it, or not at all. */
function fitOf(name: string, search: string) {
  const at = name.indexOf(search);
  if (at === -1) return 0;
  if (at === 0) return 3;
  return name.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(search)) ? 2 : 1;
}

/** The servers whose name fits a search, best first and then the biggest. All of them without one. */
export function findServers(servers: PublicServer[], search: string): PublicServersAnswer {
  const wanted = simple(search.slice(0, MAX_SEARCH));
  const found = servers
    .map((server) => ({ server, fit: fitOf(simple(server.name), wanted) }))
    .filter(({ fit }) => fit > 0)
    .sort((a, b) => b.fit - a.fit || b.server.members - a.server.members || (a.server.id < b.server.id ? -1 : 1));
  return { servers: found.slice(0, SHOWN).map(({ server }) => server), total: found.length };
}

/** Finds servers by name, out of the ones that put a leaderboard on the website. */
export async function searchPublicServers(client: Client, search: string): Promise<PublicServersAnswer> {
  const [leveling, countings] = await Promise.all([getPublicLevelingGuildIds(), getPublicCountings()]);
  const hasLeveling = new Set(leveling);
  const hasCounting = new Set(countings.map(({ guildId }) => guildId));
  const guildIds = [...hasLeveling.union(hasCounting)];
  const addresses = await getLeaderboardAddresses(guildIds);
  const servers = guildIds.flatMap((guildId): PublicServer[] => {
    const guild = client.guilds.cache.get(guildId);
    if (!guild?.available) return [];
    return [
      {
        ...publicSummaryOf(guild, addresses.get(guildId)),
        boards: [...(hasLeveling.has(guildId) ? ['leveling' as const] : []), ...(hasCounting.has(guildId) ? ['counting' as const] : [])],
      },
    ];
  });
  return findServers(servers, search);
}
