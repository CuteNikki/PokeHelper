import {
  ChannelType,
  type Guild,
  type OverwriteData,
  OverwriteType,
  PermissionFlagsBits,
  type PermissionsString,
  RateLimitError,
  RESTJSONErrorCodes,
} from 'discord.js';

import { getFeatureSwitches } from 'database/features';
import { ensureGuild } from 'database/guild';
import { createStatsChannel, deleteStatsChannel, forgetStatsChannel, getActiveStatsChannels, type StatsChannel, type StatsKind } from 'database/statsChannels';

import { isDiscordError } from 'utility/discord';
import { formatNumber, MINUTE } from 'utility/duration';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { cacheAllMembers } from 'utility/logs/members';
import { ownsGuild } from 'utility/shards';

/**
 * Stats channels: voice channels the bot made, whose names show a number of the server, like "Members: 269". Nobody can join them.
 * Discord lets a channel be renamed only twice in 10 minutes, so the names are brought up to date every few minutes, and only when
 * the number changed.
 */

export const MAX_STATS_CHANNELS = 10;
/** The longest a channel's name can be. */
export const MAX_STATS_NAME_LENGTH = 100;
/** How often the names are brought up to date. */
export const STATS_INTERVAL = 5 * MINUTE;

export const STATS_KINDS = ['members', 'humans', 'bots', 'boosts', 'role'] as const satisfies readonly StatsKind[];

/** What the bot needs where it makes them: seeing and making them, and keeping everyone else from joining. */
export const STATS_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'Connect', 'ManageChannels', 'ManageRoles'];

/** The placeholders of a name: the number, and the role's name for a role's members. */
export const COUNT_PLACEHOLDER = '{count}';
export const ROLE_PLACEHOLDER = '{role}';

/** The name a new stats channel of a kind gets, in the server's language. */
export const defaultStatsName = (kind: StatsKind, t: Translate) => t(`statsChannels.defaults.${kind}`);

/** How many there are of what a stats channel counts. Bots and roles are counted from the cached members, which are all loaded. */
export function countFor(guild: Guild, kind: StatsKind, roleId: string | null): number {
  switch (kind) {
    case 'members':
      return guild.memberCount;
    case 'bots':
      return guild.members.cache.filter((member) => member.user.bot).size;
    case 'humans':
      return guild.memberCount - guild.members.cache.filter((member) => member.user.bot).size;
    case 'boosts':
      return guild.premiumSubscriptionCount ?? 0;
    case 'role':
      return (roleId && guild.roles.cache.get(roleId)?.members.size) || 0;
  }
}

/** A stats channel's name with its number and role filled in, no longer than a channel's name can be. */
export function statsNameOf(template: string, count: number, roleName: string | null, t: Translate) {
  return template
    .replaceAll(COUNT_PLACEHOLDER, formatNumber(count, t))
    .replaceAll(ROLE_PLACEHOLDER, () => roleName ?? '')
    .trim()
    .slice(0, MAX_STATS_NAME_LENGTH);
}

/** The name a stats channel should have right now. */
export function currentStatsName(guild: Guild, row: Pick<StatsChannel, 'kind' | 'roleId' | 'name'>) {
  const role = row.roleId ? guild.roles.cache.get(row.roleId) : undefined;
  return statsNameOf(row.name, countFor(guild, row.kind, row.roleId), role?.name ?? null, guildTranslate(guild));
}

/** Whether counting needs the server's members, which are loaded first if some are missing. */
const needsMembers = (kind: StatsKind) => kind === 'humans' || kind === 'bots' || kind === 'role';

/** The permissions the bot is missing to make stats channels in a category, or outside of any. */
export function missingStatsPermissions(guild: Guild, categoryId: string | null): PermissionsString[] {
  const me = guild.members.me;
  if (!me) return STATS_PERMISSIONS;
  const category = categoryId ? guild.channels.cache.get(categoryId) : undefined;
  const granted = category ? category.permissionsFor(me) : me.permissions;
  return STATS_PERMISSIONS.filter((permission) => !granted.has(permission));
}

/** Nobody joins it, and the bot keeps what it needs to rename it, as a member overwrite that no role can take away. */
function overwrites(guild: Guild): OverwriteData[] {
  return [
    { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: PermissionFlagsBits.Connect },
    {
      id: guild.client.user.id,
      type: OverwriteType.Member,
      allow: PermissionFlagsBits.ViewChannel | PermissionFlagsBits.Connect | PermissionFlagsBits.ManageChannels,
    },
  ];
}

/** Make the voice channel of a new stats channel, already named, in a category or at the top of the server. */
export async function makeStatsChannel(guild: Guild, row: Pick<StatsChannel, 'kind' | 'roleId' | 'name'>, categoryId: string | null) {
  if (needsMembers(row.kind)) await cacheAllMembers([guild]);
  return guild.channels.create({
    name: currentStatsName(guild, row),
    type: ChannelType.GuildVoice,
    parent: categoryId,
    permissionOverwrites: overwrites(guild),
    reason: 'Stats channel',
  });
}

/** Make a stats channel in Discord and note it. When noting it fails, the channel is deleted again, so none is left that nothing renames. */
export async function addStatsChannel(guild: Guild, row: Pick<StatsChannel, 'kind' | 'roleId' | 'name'>, categoryId: string | null) {
  await ensureGuild(guild.id);
  const channel = await makeStatsChannel(guild, row, categoryId);
  try {
    return await createStatsChannel(guild.id, { ...row, channelId: channel.id }, channel.name);
  } catch (error) {
    await channel
      .delete('Stats channel could not be saved')
      .catch((deleteError: unknown) => logger.warn(deleteError, `Stats channel ${channel.id} in guild ${guild.id} couldn't be saved or deleted again`));
    throw error;
  }
}

/**
 * Delete a stats channel's voice channel, then forget it. When Discord refuses, it's kept, so deleting it can be tried again, rather than
 * leaving a channel that's no longer renamed. Returns whether it's gone.
 */
export async function removeStatsChannel(guild: Guild, row: StatsChannel, item: string): Promise<boolean> {
  const channel = guild.channels.cache.get(row.channelId);
  const isGone =
    !channel ||
    (await channel.delete('Stats channel deleted').then(
      () => true,
      (error: unknown) => {
        if (isDiscordError(error, RESTJSONErrorCodes.UnknownChannel)) return true;
        logger.warn(error, `Failed to delete stats channel ${row.channelId} in guild ${guild.id}`);
        return false;
      },
    ));
  if (isGone) await deleteStatsChannel(row, item);
  return isGone;
}

/** When each channel can be renamed again, after Discord said it was renamed too often. */
const retryAt = new Map<string, number>();

/** Bring a stats channel's name up to date. Skipped while Discord won't rename it, as the next run tries again. */
export async function refreshStatsChannel(guild: Guild, row: StatsChannel, now = Date.now()) {
  const channel = guild.channels.cache.get(row.channelId);
  if (channel?.type !== ChannelType.GuildVoice) return;
  if ((retryAt.get(row.channelId) ?? 0) > now) return;
  const name = currentStatsName(guild, row);
  if (channel.name === name) return;
  try {
    await channel.setName(name, 'Stats channel');
    retryAt.delete(row.channelId);
  } catch (error) {
    if (error instanceof RateLimitError) retryAt.set(row.channelId, now + error.timeToReset);
    else logger.warn(error, `Failed to rename stats channel ${row.channelId} in guild ${guild.id}`);
  }
}

/** Bring a server's stats channels up to date right away, like after they were changed, while it keeps them up to date. */
export async function refreshStatsChannels(guild: Guild, rows: StatsChannel[]) {
  if (rows.length === 0 || !(await getFeatureSwitches(guild.id)).statsChannelsEnabled) return;
  if (rows.some(({ kind }) => needsMembers(kind))) await cacheAllMembers([guild]);
  for (const row of rows) await refreshStatsChannel(guild, row);
}

/** Bring every stats channel of the servers this process has up to date. */
export async function runStatsJob(client: Guild['client']) {
  const byGuild = Map.groupBy(await getActiveStatsChannels(), (row) => row.guildId);
  for (const [guildId, rows] of byGuild) {
    const guild = client.guilds.cache.get(guildId);
    // One that's unavailable, like in an outage, has no channels to go by, which would look like they're all gone
    if (!guild?.available || !ownsGuild(client, guildId)) continue;
    // Deleted while the bot was offline. A server's channels are always all cached, so one that isn't is gone
    const gone = rows.filter((row) => !guild.channels.cache.has(row.channelId));
    for (const row of gone) await forgetStatsChannel(row.channelId);
    const left = rows.filter((row) => !gone.includes(row));
    if (left.some(({ kind }) => needsMembers(kind))) await cacheAllMembers([guild]);
    for (const row of left) await refreshStatsChannel(guild, row);
  }
}
