import type { Access } from 'api/access';
import { asFields, asOneOf, asText, orNull, SNOWFLAKE } from 'api/content';
import { ApiError } from 'api/error';
import type { LeaderboardAddressAnswer } from 'api/types';

import { isUniqueViolation } from 'database/errors';
import { ensureGuild, getGuildIdByAddress, getLeaderboardAddress, setLeaderboardAddress } from 'database/guild';

import { diffSettings, recordChange } from 'utility/history';
import { asLeaderboardAddress, isReservedAddress, MAX_ADDRESS_LENGTH, MIN_ADDRESS_LENGTH } from 'utility/leaderboardAddress';

/** The server a leaderboard's address is about: its ID, or the short one it picked. */
export async function guildIdOf(address: string): Promise<string> {
  if (SNOWFLAKE.test(address)) return address;
  const short = asLeaderboardAddress(address);
  const guildId = short && (await getGuildIdByAddress(short));
  if (!guildId) throw new ApiError('notFound');
  return guildId;
}

export const addressAnswer = async (guildId: string): Promise<LeaderboardAddressAnswer> => ({
  address: await getLeaderboardAddress(guildId),
  limits: { min: MIN_ADDRESS_LENGTH, max: MAX_ADDRESS_LENGTH },
});

/** Give the server's leaderboards a short address, or none. Its page is only where it's changed, as leveling and counting share it. */
export async function saveLeaderboardAddress({ guild }: Access, body: unknown): Promise<LeaderboardAddressAnswer> {
  const sent = asFields(body);
  const area = asOneOf(['leveling', 'counting'] as const)(sent.page);
  const text = orNull(asText(MAX_ADDRESS_LENGTH))(sent.address);
  const address = text === null ? null : asLeaderboardAddress(text);
  if (text !== null && address === null) throw new ApiError('invalid');
  if (address !== null && isReservedAddress(address)) throw new ApiError('addressTaken');

  await ensureGuild(guild.id);
  const before = await getLeaderboardAddress(guild.id);
  try {
    await setLeaderboardAddress(guild.id, address);
  } catch (error) {
    throw isUniqueViolation(error) ? new ApiError('addressTaken') : error;
  }
  const fields = diffSettings(guild, { address: before }, { address });
  if (fields.length > 0) recordChange({ guildId: guild.id, area, action: 'changed', fields });
  return addressAnswer(guild.id);
}
