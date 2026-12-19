import { ChannelType, type Client, type Guild, type GuildBasedChannel, type GuildMember, StickerFormatType } from 'discord.js';

import type {
  AdminMember,
  AdminMembersAnswer,
  AdminChannel,
  AdminInvite,
  AdminRole,
  AdminServerAnswer,
  AdminServersAnswer,
  AdminServerSummary,
} from 'api/types';
import { asSnowflake } from 'api/content';
import { ApiError } from 'api/error';
import { CHANNEL_KINDS, INVITE_PERMISSIONS, summaryOf } from 'api/servers';

import { getFeatureStates } from 'database/features';

import { isDeveloper } from 'utility/developers';
import { fetchMember } from 'utility/discord';

/** How big emojis are asked for, twice the size they're shown in, for sharp screens. */
const EMOJI_SIZE = 64;

/** How big the owner's picture is asked for, which is sharp at the size the page shows it in. */
const AVATAR_SIZE = 64;

/**
 * What only the bot's developers may see: every server it's on. Checked on every request, like a server's managers, so it goes by the
 * Developer Portal and not by anything the dashboard says.
 */
async function requireDeveloper(client: Client<true>, userId: string) {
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

/** How many members a page of them has, which is the most Discord gives at once. */
const MEMBERS_PER_PAGE = 100;

const memberOf = (member: GuildMember): AdminMember => ({
  id: member.id,
  username: member.user.username,
  globalName: member.user.globalName,
  nickname: member.nickname,
  avatar: member.displayAvatarURL({ size: AVATAR_SIZE }),
  isBot: member.user.bot,
  joinedAt: member.joinedTimestamp,
  roleIds: member.roles.cache
    .filter((role) => role.id !== member.guild.id)
    .sort((a, b) => b.position - a.position)
    .map((role) => role.id),
});

/**
 * A page of a server's members, asked from Discord each time instead of loading them all into the cache, which takes long on big servers.
 * Without a query, by ID, as Discord lists them. A query finds names that start with it, like Discord's search, or someone by their ID.
 */
export async function listAnyMembers(
  client: Client<true>,
  userId: string,
  guildId: string,
  query: string | null,
  after: string | null,
): Promise<AdminMembersAnswer> {
  await requireDeveloper(client, userId);
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new ApiError('notFound');
  if (!guild.available) throw new ApiError('unavailable');

  const search = query?.trim().slice(0, MAX_QUERY);
  if (search) {
    if (/^\d{17,20}$/.test(search)) {
      const member = await fetchMember(guild, search);
      if (member === undefined) throw new ApiError('unavailable');
      return { members: member ? [memberOf(member)] : [], next: null };
    }
    const found = await guild.members.search({ query: search, limit: MEMBERS_PER_PAGE, cache: false });
    return { members: found.map(memberOf), next: null };
  }
  const page = await guild.members.list({ limit: MEMBERS_PER_PAGE, cache: false, ...(after && { after: asSnowflake(after) }) });
  return { members: page.map(memberOf), next: page.size === MEMBERS_PER_PAGE ? (page.lastKey() ?? null) : null };
}

export async function describeAnyServer(client: Client<true>, userId: string, guildId: string): Promise<AdminServerAnswer> {
  await requireDeveloper(client, userId);
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new ApiError('notFound');
  if (!guild.available) throw new ApiError('unavailable');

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
