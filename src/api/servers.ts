import { ChannelType, type Client, type Guild, GuildFeature, type GuildMember, OAuth2Scopes, type PermissionsString } from 'discord.js';

import type { Access } from 'api/access';
import { getPublicUsage } from 'api/insights';
import type {
  BotAnswer,
  HomeAnswer,
  PublicServerSummary,
  ServerAnswer,
  ServerChannel,
  ServerMember,
  ServersAnswer,
  ServerSummary,
  StatusAnswer,
} from 'api/types';

import { getBotProfile } from 'database/botProfile';

import { isDeveloper } from 'utility/developers';
import { botEmojis } from 'utility/emojis';
import { wantedTheme } from 'utility/profileTheme';
import { WELCOME_CHANNEL_PERMISSIONS } from 'utility/welcome/message';
import { getRoleProblem, isRoleAboveMember } from 'utility/roles';
import { missingBotPermissions } from 'utility/settings';

/** Like Discord orders names: by each character's code, not by language, so `Z` comes before `a`. */
const byCharacters = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** How big the pictures of servers and the bot are asked for, which is sharp at the sizes the dashboard shows them in. */
const ICON_SIZE = 128;
/** Role icons sit next to a name in a list, so a small picture is enough. */
const ROLE_ICON_SIZE = 32;

/** Everything the bot's features use, as in the README. */
export const INVITE_PERMISSIONS: PermissionsString[] = [
  'ViewChannel',
  'SendMessages',
  'AttachFiles',
  'AddReactions',
  'ReadMessageHistory',
  'ManageRoles',
  'ManageChannels',
  'Connect',
  'MoveMembers',
  'ViewAuditLog',
  'ModerateMembers',
  'KickMembers',
  'BanMembers',
  'ManageMessages',
];

export const summaryOf = (guild: Guild): ServerSummary => ({
  id: guild.id,
  name: guild.name,
  icon: guild.iconURL({ size: ICON_SIZE }),
  members: guild.memberCount,
});

/** The same for the leaderboards on the website, with the address it picked for them. */
export const publicSummaryOf = (guild: Guild, address: string | null | undefined): PublicServerSummary => ({ ...summaryOf(guild), address: address ?? null });

export const describeBot = (client: Client<true>): BotAnswer => ({
  name: client.user.displayName,
  avatar: client.user.displayAvatarURL({ size: ICON_SIZE }),
  invite: client.generateInvite({ scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands], permissions: INVITE_PERMISSIONS }),
});

export const describeStatus = async (client: Client<true>): Promise<StatusAnswer> => ({
  // -1 until the first heartbeat is answered
  ping: client.ws.ping >= 0 ? client.ws.ping : null,
  since: client.readyAt.toISOString(),
  servers: client.guilds.cache.size,
  // Also when its profile doesn't change, like a dev copy's, so the website still goes with the calendar. Without the database, the
  // status is still worth answering, with the theme of the day
  theme: wantedTheme(client, (await getBotProfile().catch(() => null))?.override ?? null),
});

/** How many public servers the home page shows at most. */
const SHOWCASE_SIZE = 8;
/** How big their icons are asked for, twice the size they're shown in for sharp screens. */
const SHOWCASE_ICON_SIZE = 128;

/**
 * How much the bot is used, and its biggest servers that are public in Discord's server discovery, for the home page. Only those are named,
 * as anyone can find them there already; the others aren't shown without asking them.
 */
export async function describeHome(client: Client<true>): Promise<HomeAnswer> {
  const guilds = [...client.guilds.cache.values()];
  return {
    servers: guilds.length,
    members: guilds.reduce((total, guild) => total + guild.memberCount, 0),
    usage: await getPublicUsage(),
    showcase: guilds
      .filter((guild) => guild.features.includes(GuildFeature.Discoverable))
      .toSorted((a, b) => b.memberCount - a.memberCount)
      .slice(0, SHOWCASE_SIZE)
      .map((guild) => ({ name: guild.name, icon: guild.iconURL({ size: SHOWCASE_ICON_SIZE }), members: guild.memberCount })),
  };
}

/** The bot, and the servers it's on out of the ones asked about, which the dashboard knows from Discord. */
export async function listServers(client: Client<true>, userId: string, guildIds: string[]): Promise<ServersAnswer> {
  return {
    bot: describeBot(client),
    isDeveloper: await isDeveloper(client, userId),
    servers: guildIds.flatMap((id) => {
      const guild = client.guilds.cache.get(id);
      return guild ? [summaryOf(guild)] : [];
    }),
  };
}

/** What the dashboard calls the kinds of channels. Media channels are forums of pictures. */
export const CHANNEL_KINDS: Partial<Record<ChannelType, ServerChannel['kind']>> = {
  [ChannelType.GuildText]: 'text',
  [ChannelType.GuildAnnouncement]: 'announcement',
  [ChannelType.GuildVoice]: 'voice',
  [ChannelType.GuildStageVoice]: 'stage',
  [ChannelType.GuildForum]: 'forum',
  [ChannelType.GuildMedia]: 'forum',
};

/** The channels messages are posted in, like the channel settings take. */
const TEXT_CHANNELS: ChannelType[] = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const memberOf = (member: GuildMember): ServerMember => ({ id: member.id, name: member.displayName });

export function describeServer({ guild, member }: Access): ServerAnswer {
  const owner = guild.members.cache.get(guild.ownerId);
  const canHandOutRoles = member.id === guild.ownerId || member.permissions.has('ManageRoles');
  return {
    ...summaryOf(guild),
    categories: guild.channels.cache
      .filter((channel) => channel.type === ChannelType.GuildCategory)
      .sort((a, b) => a.rawPosition - b.rawPosition)
      .map(({ id, name }) => ({ id, name })),
    channels: guild.channels.cache
      .filter((channel) => !channel.isThread() && channel.type !== ChannelType.GuildCategory)
      // In the order Discord shows them: by category, then by position in it
      .sort((a, b) => {
        const [first, second] = [a, b].map((channel) => (channel.isThread() ? null : channel));
        return (first?.parent?.rawPosition ?? -1) - (second?.parent?.rawPosition ?? -1) || (first?.rawPosition ?? 0) - (second?.rawPosition ?? 0);
      })
      .map((channel) => ({
        id: channel.id,
        name: channel.name,
        kind: CHANNEL_KINDS[channel.type] ?? 'text',
        isText: TEXT_CHANNELS.includes(channel.type),
        canPost: missingBotPermissions(guild, channel.id, WELCOME_CHANNEL_PERMISSIONS).length === 0,
        canView: missingBotPermissions(guild, channel.id, ['ViewChannel']).length === 0,
        categoryId: channel.isThread() ? null : channel.parentId,
      })),
    roles: guild.roles.cache
      .filter((role) => role.id !== guild.id)
      .sort((a, b) => b.position - a.position)
      .map((role) => ({
        id: role.id,
        name: role.name,
        color: role.colors.primaryColor,
        icon: role.iconURL({ size: ROLE_ICON_SIZE }),
        emoji: role.unicodeEmoji,
        canGive: canHandOutRoles && getRoleProblem(guild, role.id) === null && !isRoleAboveMember(member, role.id),
      })),
    // Locked ones too, and by name a character at a time, capitals before small letters, like Discord's picker
    emojis: guild.emojis.cache
      .sorted((a, b) => byCharacters(a.name ?? '', b.name ?? '') || a.id.length - b.id.length || byCharacters(a.id, b.id))
      .map((emoji) => ({ id: emoji.id, name: emoji.name, animated: emoji.animated, isLocked: emoji.available === false })),
    botEmojis: botEmojis(),
    member: memberOf(member),
    owner: owner ? memberOf(owner) : null,
  };
}
