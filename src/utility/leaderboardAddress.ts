/** How short and long a leaderboard's short address can be. */
export const MIN_ADDRESS_LENGTH = 3;
export const MAX_ADDRESS_LENGTH = 32;

/** What the website and the API have at these addresses already. */
const RESERVED = new Set(['counting', 'leveling', 'servers']);
/** Words of a to z and numbers, with one - between them. */
const ADDRESS_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A server's ID, which is an address of its own. */
const ID_PATTERN = /^\d{16,20}$/;

/** A leaderboard's short address as it's kept, lowercase, or null if it can't be one. */
export function asLeaderboardAddress(text: string): string | null {
  const address = text.trim().toLowerCase();
  return address.length >= MIN_ADDRESS_LENGTH && address.length <= MAX_ADDRESS_LENGTH && ADDRESS_PATTERN.test(address) ? address : null;
}

/** Whether nobody can have an address, as it's a page of the website or could be another server's ID. */
export const isReservedAddress = (address: string) => RESERVED.has(address) || ID_PATTERN.test(address);
