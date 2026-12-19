import { ChannelType, type Client, type Guild, type GuildBasedChannel, type GuildMember, StickerFormatType } from 'discord.js';

import type {
  AdminMemberSort,
  AdminMember,
  AdminMembersAnswer,
  AdminChannel,
  AdminInvite,
  AdminRole,
  AdminServerAnswer,
  AdminServersAnswer,
  AdminServerSummary,
} from 'api/types';
import { asOneOf, asSnowflake } from 'api/content';
import { ApiError } from 'api/error';
import { CHANNEL_KINDS, INVITE_PERMISSIONS, summaryOf } from 'api/servers';

import { getFeatureStates } from 'database/features';

import { isDeveloper } from 'utility/developers';
import { logger } from 'utility/logger';

/** How big emojis are asked for, twice the size they're shown in, for sharp screens. */
const EMOJI_SIZE = 64;

/** How big the owner's picture is asked for, which is sharp at the size the page shows it in. */
const AVATAR_SIZE = 64;

/**
 * What only the bot's developers may see: every server it's on. Checked on every request, like a server's managers, so it goes by the
 * Developer Portal and not by anything the dashboard says.
 */
export async function requireDeveloper(client: Client<true>, userId: string) {
  if (!(await isDeveloper(client, userId))) throw new ApiError('forbidden');
}

function summarize(guild: Guild): AdminServerSummary {
  return {
    ...summaryOf(guild),
    ownerId: guild.ownerId,
    ownerName: guild.client.users.cache.get(guild.ownerId)?.username ?? null,
    joinedAt: guild.joinedTimestamp,
    createdAt: guild.createdTimestamp,
  };
}

export async function listAllServers(client: Client<true>, userId: string): Promise<AdminServersAnswer> {
  await requireDeveloper(client, userId);
  return { servers: client.guilds.cache.filter((guild) => guild.available).map(summarize) };
}

/** Whether the bot knows every member, which counting who has a role needs. */
const knowsAllMembers = (guild: Guild) => guild.members.cache.size >= guild.memberCount;

/** Categories with their channels under them, then the next category, like Discord's list. Threads are left out. */
function channelsOf(guild: Guild): AdminChannel[] {
  const canView = (channel: GuildBasedChannel) => guild.members.me?.permissionsIn(channel).has('ViewChannel') ?? false;
  const byPosition = (a: GuildBasedChannel, b: GuildBasedChannel) => ('rawPosition' in a && 'rawPosition' in b ? a.rawPosition - b.rawPosition : 0);
  const all = [...guild.channels.cache.filter((channel) => !channel.isThread()).values()].sort(byPosition);
  const inCategory = (categoryId: string | null) =>
    all
      .filter((channel) => channel.type !== ChannelType.GuildCategory && channel.parentId === categoryId)
      .map((channel) => ({ id: channel.id, name: channel.name, kind: CHANNEL_KINDS[channel.type] ?? 'text', canView: canView(channel), categoryId }));
  return [
    ...inCategory(null),
    ...all
      .filter((channel) => channel.type === ChannelType.GuildCategory)
      .flatMap((category) => [
        { id: category.id, name: category.name, kind: 'category' as const, canView: canView(category), categoryId: null },
        ...inCategory(category.id),
      ]),
  ];
}

function rolesOf(guild: Guild): AdminRole[] {
  const counted = knowsAllMembers(guild);
  return guild.roles.cache
    .filter((role) => role.id !== guild.id)
    .sort((a, b) => b.position - a.position)
    .map((role) => ({
      id: role.id,
      name: role.name,
      color: role.colors.primaryColor,
      members: counted ? role.members.size : null,
      isManaged: role.managed,
      isAdmin: role.permissions.has('Administrator'),
    }));
}

/** The server's invites, which Discord only shows with Manage Server. */
async function invitesOf(guild: Guild): Promise<AdminInvite[] | null> {
  if (!guild.members.me?.permissions.has('ManageGuild')) return null;
  const invites = await guild.invites.fetch().catch(() => null);
  return (
    invites
      ?.sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0))
      .map((invite) => ({
        code: invite.code,
        url: invite.url,
        channel: invite.channel?.name ?? null,
        inviter: invite.inviter?.username ?? null,
        uses: invite.uses ?? 0,
        maxUses: invite.maxUses || null,
        expiresAt: invite.expiresTimestamp,
      })) ?? null
  );
}

/** The longest search for members, as names can't be longer. */
const MAX_QUERY = 32;

/** The most roles members are filtered by at once, which is as many as a server can have. */
const MAX_ROLES = 250;

/** Members being loaded per server, so asking twice at once loads them once. */
const loading = new Map<string, Promise<unknown>>();

/**
 * Loads all of a server's members into the cache, unless they're there already, which filtering by role and counting need. Discord sends
 * them over the gateway, a thousand at a time, so even a big server takes seconds, and only the first time.
 */
async function loadAllMembers(guild: Guild) {
  if (knowsAllMembers(guild)) return;
  let load = loading.get(guild.id);
  if (!load) {
    load = guild.members
      .fetch()
      .catch((error: unknown) => logger.warn(error, `Failed to load the members of guild ${guild.id}`))
      .finally(() => loading.delete(guild.id));
    loading.set(guild.id, load);
  }
  await load;
}

const memberOf = (member: GuildMember): AdminMember => ({
  id: member.id,
  username: member.user.username,
  globalName: member.user.globalName,
  nickname: member.nickname,
  avatar: member.displayAvatarURL({ size: AVATAR_SIZE }),
  isBot: member.user.bot,
  joinedAt: member.joinedTimestamp,
  createdAt: member.user.createdTimestamp,
  roleIds: member.roles.cache
    .filter((role) => role.id !== member.guild.id)
    .sort((a, b) => b.position - a.position)
    .map((role) => role.id),
});

/** How many members a page can have, the first being the default. */
const PAGE_SIZES = [25, 50, 100];

const MEMBER_ORDERS: Record<AdminMemberSort, (a: GuildMember, b: GuildMember) => number> = {
  newest: (a, b) => (b.joinedTimestamp ?? 0) - (a.joinedTimestamp ?? 0),
  oldest: (a, b) => (a.joinedTimestamp ?? 0) - (b.joinedTimestamp ?? 0),
  newAccounts: (a, b) => b.user.createdTimestamp - a.user.createdTimestamp,
  oldAccounts: (a, b) => a.user.createdTimestamp - b.user.createdTimestamp,
  name: (a, b) => a.displayName.localeCompare(b.displayName, 'en'),
};
/** The first is the default. */
const SORTS = Object.keys(MEMBER_ORDERS) as AdminMemberSort[];

/** A page of a server's members, found by a part of their names or ID, and by roles they all have, in the order asked for. */
export async function listAnyMembers(client: Client<true>, userId: string, guildId: string, params: URLSearchParams): Promise<AdminMembersAnswer> {
  await requireDeveloper(client, userId);
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new ApiError('notFound');
  if (!guild.available) throw new ApiError('unavailable');

  const query = params.get('query')?.trim().slice(0, MAX_QUERY).toLowerCase() ?? '';
  // A member needs all of them, like Discord's own filter
  const roles = (params.get('roles')?.split(',') ?? [])
    .filter(Boolean)
    .slice(0, MAX_ROLES)
    .map((id) => asSnowflake(id));
  const sort = asOneOf(SORTS)(params.get('sort') ?? SORTS[0]);
  const size = Number(params.get('size') ?? PAGE_SIZES[0]);
  if (!PAGE_SIZES.includes(size)) throw new ApiError('invalid');

  await loadAllMembers(guild);
  const found = [
    ...guild.members.cache
      .filter((member) => roles.every((id) => member.roles.cache.has(id)))
      .filter(
        (member) =>
          !query || [member.id, member.user.username, member.user.globalName ?? '', member.nickname ?? ''].some((text) => text.toLowerCase().includes(query)),
      )
      .values(),
  ].sort(MEMBER_ORDERS[sort]);
  const pages = Math.max(1, Math.ceil(found.length / size));
  const page = Math.min(Math.max(1, Math.trunc(Number(params.get('page') ?? 1)) || 1), pages);
  return { members: found.slice((page - 1) * size, page * size).map(memberOf), total: found.length, page, pages, sorts: SORTS, sizes: PAGE_SIZES };
}

export async function describeAnyServer(client: Client<true>, userId: string, guildId: string): Promise<AdminServerAnswer> {
  await requireDeveloper(client, userId);
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new ApiError('notFound');
  if (!guild.available) throw new ApiError('unavailable');

  // Before anything else, so the roles and bots are counted
  await loadAllMembers(guild);
  // Asked over REST, for how many are online, which the cache doesn't know
  const [owner, counted, features, invites] = await Promise.all([
    guild.fetchOwner().catch(() => null),
    client.guilds.fetch({ guild: guild.id, withCounts: true, force: true }).catch(() => null),
    getFeatureStates(guild.id),
    invitesOf(guild),
  ]);
  const me = guild.members.me;
  return {
    ...summarize(guild),
    ownerName: owner?.user.username ?? null,
    owner: owner
      ? { id: owner.id, name: owner.user.username, globalName: owner.user.globalName, avatar: owner.user.displayAvatarURL({ size: AVATAR_SIZE }) }
      : null,
    online: counted?.approximatePresenceCount ?? null,
    bots: knowsAllMembers(guild) ? guild.members.cache.filter((member) => member.user.bot).size : null,
    boostLevel: guild.premiumTier,
    boosts: guild.premiumSubscriptionCount ?? 0,
    locale: guild.preferredLocale,
    description: guild.description,
    vanityUrl: guild.vanityURLCode ? `https://discord.gg/${guild.vanityURLCode}` : null,
    features,
    missingPermissions: me ? INVITE_PERMISSIONS.filter((permission) => !me.permissions.has(permission)) : INVITE_PERMISSIONS,
    invites,
    channels: channelsOf(guild),
    roles: rolesOf(guild),
    emojis: guild.emojis.cache
      .sorted((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'en'))
      .map((emoji) => ({ id: emoji.id, name: emoji.name ?? '', url: emoji.imageURL({ size: EMOJI_SIZE }), isLocked: emoji.available === false })),
    stickers: guild.stickers.cache
      .sorted((a, b) => a.name.localeCompare(b.name, 'en'))
      .map((sticker) => ({ id: sticker.id, name: sticker.name, url: sticker.format === StickerFormatType.Lottie ? null : sticker.url })),
  };
}
