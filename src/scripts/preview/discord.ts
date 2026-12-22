import { RequestMethod } from '@discordjs/rest';
import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  AutocompleteInteraction,
  ButtonInteraction,
  ChannelSelectMenuInteraction,
  ChannelType,
  MessageReferenceType,
  ChatInputCommandInteraction,
  ClientApplication,
  ClientUser,
  Collection,
  ComponentType,
  InteractionType,
  MessageFlags,
  MessagePayload,
  OverwriteType,
  ModalSubmitInteraction,
  PermissionFlagsBits,
  PermissionsBitField,
  RoleSelectMenuInteraction,
  StringSelectMenuInteraction,
  UserSelectMenuInteraction,
  type APIApplicationCommandOption,
  type APIModalInteractionResponseCallbackData,
  type Guild,
  type GuildBasedChannel,
  type GuildMember,
  type Interaction,
  type Message,
  type MessageReaction,
  type TextChannel,
  type User,
  type RESTPostAPIChatInputApplicationCommandsJSONBody,
  SnowflakeUtil,
  MessageContextMenuCommandInteraction,
} from 'discord.js';

import { STATUSES } from 'art/statuses';
import { readDescription } from 'utility/description';
import { ExtendedClient } from 'classes/base/client';

import type { MessageBody } from './components';
import type { Names } from './markdown';
import { bannerColor } from './banner';
import { defaultAvatar } from './members';
import type { Profile } from './popout';
import type { PreviewMessage, Sidebar } from './page';

/**
 * A Discord without Discord, for the message previews: a client that never logs in, a made-up server, and interactions built
 * from the same data Discord sends, whose replies are kept instead of sent. Anything else that would reach Discord fails.
 */

/** Fixed made-up IDs, so the pictures stay the same between runs. Snowflakes from 2024, which only matters for default avatars. */
export const IDS = {
  bot: '1240000000000000001',
  /** Another bot, whose messages are only there to be copied. It isn't in the member list. */
  otherBot: '1240000000000000002',
  guild: '1240000000000000100',
  everyone: '1240000000000000100',
  botRole: '1240000000000000101',
  trainerRole: '1240000000000000102',
  botsRole: '1240000000000000103',
  general: '1240000000000000200',
  giveaways: '1240000000000000201',
  counting: '1240000000000000202',
  logs: '1240000000000000203',
  starboard: '1240000000000000204',
  voice: '1240000000000000205',
  textCategory: '1240000000000000300',
  staffCategory: '1240000000000000301',
  voiceCategory: '1240000000000000302',
} as const;

export interface FixtureUser {
  id: string;
  name: string;
  /** The color of their highest role, for their name. */
  color?: string;
  /** Whether the member list shows them online. */
  online?: boolean;
  /** Their picture, as a data URL. Without one they have Discord's default avatar. */
  avatar?: string;
}

export interface FixtureChannel {
  id: string;
  name: string;
  type: ChannelType;
  parent?: string;
  /** Only the server's owner and the bot see it, like a channel for the staff. */
  isPrivate?: boolean;
}

/** The language everyone and the server use, unless a step says otherwise. */
export const LOCALE = process.env.PREVIEW_LOCALE ?? 'en-US';

/** What scenes can change about the made-up server, before the client is made. */
export interface ServerOptions {
  name: string;
  users: FixtureUser[];
  roles: { id: string; name: string; color: number }[];
  channels: FixtureChannel[];
  /** Other names for the usual channels, by ID, like in another language. */
  channelNames?: Record<string, string>;
  /** The hashes of the server's icon and banner, whose pictures whoever shows them answers for, as Discord doesn't know them. */
  icon?: string;
  banner?: string;
}

/** The members of the made-up server. The first one uses the commands. */
export const USERS: FixtureUser[] = [
  { id: '1240000000000001001', name: 'Alex', color: '#e91e63', online: true },
  { id: '1240000000000001002', name: 'Sam', color: '#3498db', online: true },
  { id: '1240000000000001003', name: 'Robin' },
  { id: '1240000000000001004', name: 'Kim', online: true },
  { id: '1240000000000001005', name: 'Jo' },
];

/** The server's channels, in categories like a new server's, with the logs on their own for the staff. */
const CHANNELS: FixtureChannel[] = [
  { id: IDS.textCategory, name: 'Text Channels', type: ChannelType.GuildCategory },
  { id: IDS.general, name: 'general', type: ChannelType.GuildText, parent: IDS.textCategory },
  { id: IDS.giveaways, name: 'giveaways', type: ChannelType.GuildText, parent: IDS.textCategory },
  { id: IDS.counting, name: 'counting', type: ChannelType.GuildText, parent: IDS.textCategory },
  { id: IDS.starboard, name: 'starboard', type: ChannelType.GuildText, parent: IDS.textCategory },
  { id: IDS.staffCategory, name: 'Staff', type: ChannelType.GuildCategory },
  { id: IDS.logs, name: 'logs', type: ChannelType.GuildText, parent: IDS.staffCategory },
  { id: IDS.voiceCategory, name: 'Voice Channels', type: ChannelType.GuildCategory },
  { id: IDS.voice, name: 'General', type: ChannelType.GuildVoice, parent: IDS.voiceCategory },
];

const BOT_NAME = 'Poke Helper';
const OTHER_BOT_NAME = 'Announcer';
/** The role color the bot's name has in Discord. */
const BOT_COLOR = '#1abc9c';
/** Apps keep a discriminator after their username, the bot's is this. */
const BOT_TAG = 'Poke Helper#4987';

const ALL = PermissionsBitField.All.toString();

/** A new made-up snowflake for messages and interactions, made now, as handlers read the time from it (like "3 seconds ago"). */
export const snowflake = () => SnowflakeUtil.generate().toString();

/** discord.js keeps its constructors to itself, as only it builds these from Discord's data, which is what this does too. */
const construct = <T>(type: unknown, ...args: unknown[]): T => Reflect.construct(type as new (...args: unknown[]) => T, args);

/** The bot's made-up owner, who isn't on the server. */
const DEVELOPER_ID = '1240000000000009999';

/** Names a made-up member's picture in its address on Discord, which `pictureOf` turns back into the picture. */
export const AVATAR_HASH = 'preview';
const AVATAR_URL = /^https:\/\/cdn\.discordapp\.com\/avatars\/(\d+)\/preview\./;

/** The picture of the member whose avatar a URL on Discord is, if it's one of the made-up ones. */
export const pictureOf = (url: string) => USERS.find((user) => user.id === AVATAR_URL.exec(url)?.[1])?.avatar;

const rawUser = (user: FixtureUser | { id: string; name: string }, bot = false) => ({
  id: user.id,
  username: user.name.toLowerCase().replaceAll(' ', ''),
  global_name: user.name,
  discriminator: '0',
  avatar: 'avatar' in user && user.avatar ? AVATAR_HASH : null,
  bot,
});

const rawMember = (user: FixtureUser | { id: string; name: string }, roles: string[], bot = false) => ({
  user: rawUser(user, bot),
  roles,
  joined_at: '2024-06-01T12:00:00.000Z',
  deaf: false,
  mute: false,
  flags: 0,
  nick: null,
});

/** The roles the members were given while a scene plays, like by a role menu. */
const givenRoles = new Map<string, Set<string>>();
const rolesOf = (userId: string) => [...(givenRoles.get(userId) ?? [])];

/** The commands as Discord would list them once registered, with their made-up IDs. */
let registeredCommands: unknown[] = [];

/** Register the commands with the made-up Discord, by name with their IDs. */
export function registerCommands(client: ExtendedClient, ids: Map<string, string>) {
  registeredCommands = [...client.commands.values()]
    .filter((command) => !command.options.devOnly)
    .map((command) => ({ ...command.options.data.toJSON(), id: ids.get(command.options.data.name), application_id: IDS.bot, version: '1' }));
}

/** The other servers' channels, by ID, each with its server's. Any other channel is on the usual server. */
const otherServers = new Map<string, string>();
const serverOf = (channelId: string) => otherServers.get(channelId) ?? IDS.guild;

const rawChannel = (channel: FixtureChannel, position: number) => ({
  id: channel.id,
  type: channel.type,
  name: channel.name,
  position,
  parent_id: channel.parent ?? null,
  permission_overwrites: channel.isPrivate
    ? [{ id: serverOf(channel.id), type: OverwriteType.Role, allow: '0', deny: PermissionFlagsBits.ViewChannel.toString() }]
    : [],
  guild_id: serverOf(channel.id),
  nsfw: false,
});

/** A client that has never logged in, with a made-up bot user and server. Nothing it does reaches Discord. */
export function createClient(server?: ServerOptions): { client: ExtendedClient; guild: Guild } {
  // The preview never logs in, and without a token Discord can't be reached even by mistake
  delete process.env.DISCORD_TOKEN;
  if (server) USERS.splice(0, USERS.length, ...server.users);
  const channels = [...CHANNELS.map((channel) => ({ ...channel, name: server?.channelNames?.[channel.id] ?? channel.name })), ...(server?.channels ?? [])];
  const client = new ExtendedClient({ intents: [] });
  client.rest.request = (options) => {
    // The registered commands are known here, as made up by the preview, like the help menu asks for them
    const method = options.method ?? RequestMethod.Get;
    if (method === RequestMethod.Get && options.fullRoute === `/applications/${IDS.bot}/commands`) return Promise.resolve(registeredCommands);
    // A server's own commands, which tags have. They're only made up here, so there's nothing to keep
    const own = /^\/applications\/\d+\/guilds\/\d+\/commands(?:\/(\d+))?$/.exec(options.fullRoute);
    if (own) return Promise.resolve(method === RequestMethod.Get ? [] : { ...(options.body ?? {}), id: own[1] ?? SnowflakeUtil.generate().toString() });
    // Nobody set who may use which command
    if (method === RequestMethod.Get && /^\/applications\/\d+\/guilds\/\d+\/commands\/permissions$/.test(options.fullRoute)) return Promise.resolve([]);
    // The bot's application, like for who its developers are: someone who isn't on the server, so nobody here sees the admin pages
    if (method === RequestMethod.Get && options.fullRoute === '/applications/@me') {
      return Promise.resolve({ id: IDS.bot, name: BOT_NAME, flags: 0, icon: null, description: '', owner: rawUser({ id: DEVELOPER_ID, name: 'Developer' }) });
    }
    // The made-up members, like when a command checks that someone is on the server
    const member = /^\/guilds\/\d+\/members\/(\d+)$/.exec(options.fullRoute)?.[1];
    const user = /^\/users\/(\d+)$/.exec(options.fullRoute)?.[1];
    const fixture = USERS.find((candidate) => candidate.id === (member ?? user));
    if (method === RequestMethod.Get && fixture) return Promise.resolve(member ? rawMember(fixture, rolesOf(member)) : rawUser(fixture));
    // The bot's own profile, like for its global banner, which it has none of here
    if (method === RequestMethod.Get && user === IDS.bot) return Promise.resolve({ ...rawUser({ id: IDS.bot, name: BOT_NAME }, true), banner: null });
    // Roles given to a member, which Discord answers with the member as they are now
    if (method === RequestMethod.Patch && member && fixture) {
      const { roles } = (options.body ?? {}) as { roles?: string[] };
      if (roles) givenRoles.set(member, new Set(roles));
      return Promise.resolve(rawMember(fixture, rolesOf(member)));
    }
    // A role given to or taken from a member, like by a role menu
    const given = /^\/guilds\/\d+\/members\/(\d+)\/roles\/(\d+)$/.exec(options.fullRoute);
    if ((method === RequestMethod.Put || method === RequestMethod.Delete) && given) {
      const [, userId, roleId] = given as unknown as [string, string, string];
      const roles = givenRoles.get(userId) ?? new Set();
      givenRoles.set(userId, method === RequestMethod.Put ? roles.add(roleId) : roles.difference(new Set([roleId])));
      return Promise.resolve(undefined);
    }
    const handled = activeChat && (serverRoute(method, options.fullRoute, options.body) ?? channelRoute(activeChat, method, options.fullRoute, options));
    if (handled) return handled;
    return Promise.reject(new Error(`The preview doesn't talk to Discord (${options.method ?? 'GET'} ${options.fullRoute})`));
  };

  client.user = construct<ClientUser>(ClientUser, client, rawUser({ id: IDS.bot, name: BOT_NAME }, true));
  client.application = construct<ClientApplication>(ClientApplication, client, { id: IDS.bot, name: BOT_NAME, flags: 0, icon: null, description: '' });

  const guild = (client.guilds as unknown as { _add: (data: unknown) => Guild })._add({
    id: IDS.guild,
    name: server?.name ?? 'Preview Server',
    icon: server?.icon ?? null,
    banner: server?.banner ?? null,
    owner_id: USERS[0]!.id,
    afk_timeout: 300,
    verification_level: 1,
    default_message_notifications: 0,
    explicit_content_filter: 0,
    mfa_level: 0,
    nsfw_level: 0,
    premium_tier: 0,
    preferred_locale: LOCALE,
    features: [],
    emojis: [],
    stickers: [],
    member_count: USERS.length + 1,
    roles: [
      {
        id: IDS.everyone,
        name: '@everyone',
        permissions: '1071698660929',
        position: 0,
        colors: { primary_color: 0, secondary_color: null, tertiary_color: null },
        hoist: false,
        managed: false,
        mentionable: false,
        flags: 0,
      },
      {
        id: IDS.trainerRole,
        name: 'Trainer',
        permissions: '0',
        position: 1,
        colors: { primary_color: 0xe67e22, secondary_color: null, tertiary_color: null },
        hoist: false,
        managed: false,
        mentionable: false,
        flags: 0,
      },
      {
        id: IDS.botsRole,
        name: 'Bots',
        permissions: '0',
        position: 2,
        colors: { primary_color: 0x95a5a6, secondary_color: null, tertiary_color: null },
        hoist: false,
        managed: false,
        mentionable: false,
        flags: 0,
      },
      ...(server?.roles ?? []).map((role, index) => ({
        id: role.id,
        name: role.name,
        permissions: '0',
        position: 3 + index,
        colors: { primary_color: role.color, secondary_color: null, tertiary_color: null },
        hoist: false,
        managed: false,
        mentionable: false,
        flags: 0,
      })),
      {
        id: IDS.botRole,
        name: BOT_NAME,
        permissions: ALL,
        position: 3 + (server?.roles.length ?? 0),
        colors: { primary_color: 0x1abc9c, secondary_color: null, tertiary_color: null },
        hoist: false,
        managed: true,
        mentionable: false,
        flags: 0,
      },
    ],
    channels: channels.map((channel, position) => rawChannel(channel, position)),
    members: [rawMember({ id: IDS.bot, name: BOT_NAME }, [IDS.botRole], true), ...USERS.map((user) => rawMember(user, []))],
  });

  // Everyone is in the cache already, and asking Discord for all members goes through the gateway, which the preview doesn't have
  const fetchMembers = guild.members.fetch.bind(guild.members);
  guild.members.fetch = ((options?: Parameters<typeof fetchMembers>[0]) =>
    options === undefined ? Promise.resolve(guild.members.cache.clone()) : fetchMembers(options)) as typeof guild.members.fetch;

  return { client, guild };
}

/** Voice channels come after the others in their category, as in Discord's channel list. */
const isVoiceLike = (type: ChannelType) => type === ChannelType.GuildVoice || type === ChannelType.GuildStageVoice;

/**
 * The channel list as Discord shows it to a member: the channels outside a category first, then each category with its
 * channels, by position with voice channels last. With whether the member may create channels and edit them, or invite.
 */
export function sidebarOf(guild: Guild, viewerId: string): Sidebar {
  const byPosition = (a: GuildBasedChannel, b: GuildBasedChannel) =>
    Number(isVoiceLike(a.type)) - Number(isVoiceLike(b.type)) || ('position' in a ? a.position : 0) - ('position' in b ? b.position : 0);
  const all = [...guild.channels.cache.values()].filter((channel) => !channel.isThread());
  const childrenOf = (parentId: string | null) =>
    all.filter((channel) => channel.parentId === parentId && channel.type !== ChannelType.GuildCategory).sort(byPosition);
  const categories = all.filter((channel) => channel.type === ChannelType.GuildCategory).sort(byPosition);
  const entry = (channel: GuildBasedChannel) => ({ id: channel.id, name: channel.name, type: channel.type });
  const permissions = guild.members.cache.get(viewerId)?.permissions;
  return {
    server: guild.name,
    channels: [...childrenOf(null), ...categories.flatMap((category) => [category, ...childrenOf(category.id)])].map(entry),
    canManage: permissions?.has(PermissionFlagsBits.ManageChannels) ?? false,
    canInvite: permissions?.has(PermissionFlagsBits.CreateInstantInvite) ?? false,
    viewerId,
    // The bot online with the custom status it has outside the holidays, the made-up members some online and some not, and the
    // one looking always online
    members: [
      { id: IDS.bot, name: BOT_NAME, color: BOT_COLOR, bot: true, online: true, status: STATUSES.standard[0] },
      ...USERS.map((user) => ({ id: user.id, name: user.name, color: user.color, bot: false, online: user.online === true || user.id === viewerId })),
    ],
  };
}

/** With any of these, Discord puts the button for Mod View on other members' profiles, from its code; never on apps'. */
const MOD_VIEW = [
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ManageNicknames,
];

/**
 * A member's profile as the viewer sees it when they click them in the member list: the bot's, with its description from the
 * repository as its bio, or a made-up member's, whose banner is colored from their avatar like Discord does without a banner.
 * Not the viewer's own, which Discord shows with buttons to edit it.
 */
export async function profileOf(guild: Guild, memberId: string, viewerId: string): Promise<Profile> {
  if (memberId === viewerId) throw new Error("The viewer's own profile isn't drawn");
  const member = guild.members.cache.get(memberId);
  const user = USERS.find((candidate) => candidate.id === memberId);
  if (memberId !== IDS.bot && !user) throw new Error(`There's no member ${memberId}`);
  const roles = [...(member?.roles.cache.values() ?? [])].filter((role) => role.id !== guild.id).sort((a, b) => b.position - a.position);
  const permissions = guild.members.cache.get(viewerId)?.permissions;
  const shared = {
    memberId,
    roles: roles.map((role) => ({ name: role.name, color: role.colors.primaryColor ? role.hexColor : undefined, managed: role.managed })),
    canManageRoles: permissions?.has(PermissionFlagsBits.ManageRoles) ?? false,
    canModerate: MOD_VIEW.some((permission) => permissions?.has(permission)),
    servers: [guild.name],
  };
  if (!user) return { ...shared, name: BOT_NAME, tag: BOT_TAG, app: true, online: true, bio: await readDescription() };
  return {
    ...shared,
    name: user.name,
    tag: user.name.toLowerCase(),
    app: false,
    online: user.online === true,
    bannerColor: await bannerColor(defaultAvatar(user.id)),
  };
}

/** What mentions in the messages stand for: the server's members, channels and roles, and the command IDs. */
export function namesOf(guild: Guild, commands: Map<string, string>, emojis: Record<string, string>): Names {
  const users: Names['users'] = { [IDS.bot]: { name: BOT_NAME, color: BOT_COLOR, bot: true }, [IDS.otherBot]: { name: OTHER_BOT_NAME, bot: true } };
  for (const user of USERS) users[user.id] = { name: user.name, color: user.color, avatar: user.avatar };
  return {
    users,
    channels: {
      ...Object.fromEntries(guild.client.guilds.cache.flatMap((server) => server.channels.cache).map((channel) => [channel.id, channel.name])),
      ...Object.fromEntries([...dms].map(([id, userId]) => [id, `Direct messages with ${fixture(userId).name}`])),
    },
    roles: Object.fromEntries(guild.roles.cache.map((role) => [role.id, { name: role.name, color: role.colors.primaryColor ? role.hexColor : undefined }])),
    commands: Object.fromEntries([...commands].map(([name, id]) => [id, name])),
    emojis,
    locale: LOCALE === 'en-US' ? 'en-GB' : LOCALE,
    timeZone: 'Europe/Berlin',
  };
}

/**
 * The bot's commands as the command picker lists them after a slash: subcommands each as their own line, like `giveaway list`,
 * in order, only the ones starting with what was typed.
 */
export function commandList(client: ExtendedClient, typed: string): { name: string; description: string }[] {
  const rows: { name: string; description: string }[] = [];
  for (const command of client.commands.values()) {
    const definition = command.options.data.toJSON() as RESTPostAPIChatInputApplicationCommandsJSONBody;
    // Commands from a member's or message's menu aren't slash commands
    if (definition.type !== undefined && definition.type !== ApplicationCommandType.ChatInput) continue;
    const walk = (prefix: string, description: string, options: APIApplicationCommandOption[] = []) => {
      const nested = options.filter(
        (option) => option.type === ApplicationCommandOptionType.Subcommand || option.type === ApplicationCommandOptionType.SubcommandGroup,
      );
      if (!nested.length) rows.push({ name: prefix, description });
      for (const option of nested) walk(`${prefix} ${option.name}`, option.description, 'options' in option ? option.options : []);
    };
    walk(definition.name, definition.description, definition.options);
  }
  const wanted = typed.toLowerCase();
  return rows.filter((row) => row.name.startsWith(wanted)).sort((a, b) => a.name.localeCompare(b.name));
}

/** The messages a run of steps left, in order, by ID, as Discord would show them. */
export class Chat {
  messages = new Map<string, PreviewMessage>();
  /** The messages the current step sent or changed, which its picture shows. */
  touched = new Set<string>();
  /** Counts every change, so a step can wait until the handlers it started are done. */
  version = 0;
  /** The message the mouse is over in this step, who is looking and the select they opened, which only this step's picture shows. */
  hovered?: { id: string; viewerId: string; select?: string };

  set(id: string, message: PreviewMessage) {
    this.messages.set(id, message);
    this.touched.add(id);
    this.version++;
  }

  remove(id: string) {
    this.messages.delete(id);
    this.touched.delete(id);
    this.version++;
  }

  /** Add or take back someone's reaction on a message. */
  react(id: string, emoji: string, userId: string, add = true) {
    const message = this.messages.get(id);
    if (!message) return;
    const reactions = (message.reactions ?? []).map((reaction) => ({ ...reaction, userIds: [...reaction.userIds] }));
    let reaction = reactions.find((candidate) => candidate.emoji === emoji);
    if (!reaction && add) reactions.push((reaction = { emoji, userIds: [] }));
    if (reaction && add && !reaction.userIds.includes(userId)) reaction.userIds.push(userId);
    if (reaction && !add) reaction.userIds = reaction.userIds.filter((candidate) => candidate !== userId);
    this.set(id, { ...message, reactions: reactions.filter((candidate) => candidate.userIds.length > 0) });
  }

  /** Count a message in the thread it's posted in, on the message the thread was started from. */
  countInThread(threadId: string, authorId: string, body: MessageBody) {
    const starter = this.messages.get(threadId);
    if (!starter?.thread) return;
    const thread = { ...starter.thread, count: starter.thread.count + 1, last: { authorId, content: body.content ?? '' } };
    this.set(threadId, { ...starter, thread });
  }

  /** The form the last step opened, if it did. Read it before the next step begins, which closes it. */
  openForm(): PreviewMessage | undefined {
    return [...this.messages.values()].findLast((message) => message.modal);
  }

  /** The link of the newest message with the given text in it, like for a command option asking for one. */
  linkTo(match: string): string {
    const id = this.find(match);
    return `https://discord.com/channels/${IDS.guild}/${this.messages.get(id)!.channelId ?? IDS.general}/${id}`;
  }

  /** Start a step: what it shows is only what it changes. */
  beginStep() {
    this.touched.clear();
    this.hovered = undefined;
    // A form closes once the next step starts, by being sent or cancelled
    for (const [id, message] of this.messages) if (message.modal) this.messages.delete(id);
  }

  /** What the step's picture shows: what it changed, or all messages in a channel, as if it was open. */
  shown(channelId?: string): PreviewMessage[] {
    const ids = channelId ? [...this.messages].filter(([, message]) => message.channelId === channelId).map(([id]) => id) : [...this.touched];
    return ids.map((id) => {
      const message = this.messages.get(id)!;
      if (this.hovered?.id !== id) return message;
      return { ...message, hovered: message.authorId === this.hovered.viewerId ? 'own' : 'other', openSelect: this.hovered.select };
    });
  }

  /** Someone points at the newest message with the given text, which shows it with its toolbar. */
  hover(match: string, viewerId: string) {
    const id = this.find(match);
    this.hovered = { id, viewerId };
    this.touched.add(id);
  }

  /** Someone opens a select on a message, still pointing at it, which shows its choices. */
  openSelect(messageId: string, customId: string, viewerId: string) {
    this.hovered = { id: messageId, viewerId, select: customId };
    this.touched.add(messageId);
  }

  /** The newest message whose text or components contain the given text, in any channel unless one is given. */
  find(match: string, channelId?: string): string {
    const id = [...this.messages.keys()].reverse().find((key) => {
      const message = this.messages.get(key)!;
      return (!channelId || message.channelId === channelId) && JSON.stringify(message.body).includes(match);
    });
    if (!id) throw new Error(`No message with "${match}" in it`);
    return id;
  }
}

/** The chat of the scene being played, where messages the bot sends to channels go. */
let activeChat: Chat | undefined;
export const useChat = (chat: Chat) => {
  activeChat = chat;
};

const ATTACHMENT_URL = /^https:\/\/cdn\.discordapp\.com\/attachments\/\d+\/(\d+)\/([^/?]+)$/;

/** The file of a message whose URL on Discord it is, as a data URL, if it's one from the scene being played, like when the bot sends it on. */
export function fileOf(url: string) {
  const [, id = '', name = ''] = ATTACHMENT_URL.exec(url) ?? [];
  return activeChat?.messages.get(id)?.attachments[name];
}

/** Files sent with a message, by name, as data URLs. */
function dataUrls(files: { name: string; data: unknown; contentType?: string }[] = []): Record<string, string> {
  const attachments: Record<string, string> = {};
  for (const file of files) {
    const type = file.contentType ?? (file.name.endsWith('.gif') ? 'image/gif' : 'image/png');
    attachments[file.name] = `data:${type};base64,${Buffer.from(file.data as Uint8Array).toString('base64')}`;
  }
  return attachments;
}

function authorOf(userId: string) {
  if (userId === IDS.bot) return rawUser({ id: IDS.bot, name: BOT_NAME }, true);
  if (userId === IDS.otherBot) return rawUser({ id: IDS.otherBot, name: OTHER_BOT_NAME }, true);
  return rawUser(USERS.find((user) => user.id === userId) ?? { id: userId, name: 'Someone' });
}

/** A kept message as Discord sends it, for handlers that fetch it or use what sending it returned. */
function rawMessage(id: string, message: PreviewMessage) {
  const channelId = message.channelId ?? IDS.general;
  const body = message.body as MessageBody & { message_reference?: unknown };
  // discord.js updates the author's member from it, so the bot keeps its role, which settings giving roles check
  const member: Partial<ReturnType<typeof rawMember>> = rawMember({ id: message.authorId, name: '' }, message.authorId === IDS.bot ? [IDS.botRole] : []);
  delete member.user;
  return {
    id,
    channel_id: channelId,
    // Direct messages have neither, and discord.js takes a message with a server for one on it
    ...(dms.has(channelId) ? {} : { guild_id: serverOf(channelId), member }),
    ...(message.webhookId ? { webhook_id: message.webhookId } : {}),
    author: authorOf(message.authorId),
    content: body.content ?? '',
    components: body.components ?? [],
    embeds: body.embeds ?? [],
    attachments: Object.entries(message.attachments).map(([name, data]) => ({
      id: snowflake(),
      filename: name,
      size: Buffer.from(data.slice(data.indexOf(',') + 1), 'base64').length,
      content_type: /^data:([^;,]+)/.exec(data)?.[1],
      url: `https://cdn.discordapp.com/attachments/${channelId}/${id}/${name}`,
      proxy_url: `https://media.discordapp.net/attachments/${channelId}/${id}/${name}`,
    })),
    flags: body.flags ?? 0,
    timestamp: new Date().toISOString(),
    edited_timestamp: message.edited ? new Date().toISOString() : null,
    tts: false,
    mention_everyone: false,
    // The members its text mentions, which Discord sends along, like for the away notice
    mentions: [...(body.content ?? '').matchAll(/<@!?(\d+)>/g)].map((match) => authorOf(match[1]!)),
    mention_roles: [],
    pinned: false,
    type: message.usedBy ? 20 : body.message_reference ? 19 : 0,
    // discord.js checks whether these keys exist, so they're left out rather than undefined
    ...(body.message_reference ? { message_reference: body.message_reference } : {}),
    ...(message.usedBy
      ? { interaction_metadata: { id: snowflake(), type: 2, user: authorOf(message.usedBy.userId), authorizing_integration_owners: {} } }
      : {}),
    reactions: (message.reactions ?? []).map((reaction) => ({
      emoji: { id: null, name: reaction.emoji },
      count: reaction.userIds.length,
      count_details: { burst: 0, normal: reaction.userIds.length },
      me: reaction.userIds.includes(IDS.bot),
      me_burst: false,
      burst_colors: [],
    })),
  };
}

/** The channels made while a scene plays, like tickets, which the next one starts without. */
const madeChannels = new Set<string>();

/** The channels the bot made, as Discord's API gives them, with what it changed about them since. */
const changedChannels = new Map<string, object>();

/** The newest channel made while the scene plays, like a ticket's, for steps in it. */
export const newestChannel = () => [...madeChannels].at(-1);

/** Take the channels made by the scene before off the server again. */
export function resetChannels(guild: Guild) {
  for (const id of madeChannels) {
    guild.channels.cache.delete(id);
    guild.client.channels.cache.delete(id);
  }
  madeChannels.clear();
  changedChannels.clear();
  threads.clear();
}

/** Channels only one scene needs, like the staff's. */
export function addChannels(guild: Guild, channels: FixtureChannel[]) {
  const all = guild.client.channels as unknown as { _add: (data: unknown, guild: Guild) => unknown };
  for (const channel of channels) {
    all._add(rawChannel(channel, guild.channels.cache.size), guild);
    madeChannels.add(channel.id);
  }
}

/** Another server the bot and the members are on, for scenes with more than one. */
export interface FixtureServer {
  id: string;
  name: string;
  channels: FixtureChannel[];
}

export function addServers(client: ExtendedClient, servers: FixtureServer[]) {
  const role = { position: 0, colors: { primary_color: 0, secondary_color: null, tertiary_color: null }, hoist: false, mentionable: false, flags: 0 };
  for (const { id, name, channels } of servers) {
    for (const channel of channels) otherServers.set(channel.id, id);
    const botRole = String(BigInt(id) + 1n);
    (client.guilds as unknown as { _add: (data: unknown) => Guild })._add({
      id,
      name,
      icon: null,
      owner_id: USERS[0]!.id,
      preferred_locale: LOCALE,
      features: [],
      emojis: [],
      stickers: [],
      member_count: USERS.length + 1,
      roles: [
        { ...role, id, name: '@everyone', permissions: '1071698660929', managed: false },
        { ...role, id: botRole, name: BOT_NAME, permissions: ALL, managed: true, position: 1 },
      ],
      channels: channels.map((channel, position) => rawChannel(channel, position)),
      members: [rawMember({ id: IDS.bot, name: BOT_NAME }, [botRole], true), ...USERS.map((user) => rawMember(user, []))],
    });
  }
}

/** Take the servers of the scene before away again. */
export function resetServers(client: ExtendedClient) {
  for (const [channelId, guildId] of otherServers) {
    client.channels.cache.delete(channelId);
    client.guilds.cache.delete(guildId);
  }
  otherServers.clear();
}

/** The threads started while the scene plays, as Discord's API gives them. */
const threads = new Map<string, ReturnType<typeof rawThread>>();

/** The bot's direct messages with the members, by the channel's ID. */
const dms = new Map<string, string>();

/** The channel of the bot's direct messages with a member, which there is once either of them writes. */
function rawDm(userId: string) {
  const id = [...dms].find(([, other]) => other === userId)?.[0] ?? snowflake();
  dms.set(id, userId);
  return { id, type: ChannelType.DM, last_message_id: null, recipients: [authorOf(userId)] };
}

export function dmWith(client: ExtendedClient, userId: string): string {
  const raw = rawDm(userId);
  (client.channels as unknown as { _add: (data: unknown) => unknown })._add(raw);
  return raw.id;
}

/** The nickname the bot gave itself while a scene plays, like with /bot-look-config. Its pictures aren't drawn. */
let botNickname: string | null = null;

/** The part of Discord's API that makes and changes channels, like a ticket's, which the server then has, and the bot's own look there. */
function serverRoute(method: RequestMethod, route: string, body: unknown) {
  if (method === RequestMethod.Patch && route === `/guilds/${IDS.guild}/members/%40me`) {
    const { nick } = (body ?? {}) as { nick?: string | null };
    if (nick !== undefined) botNickname = nick;
    return Promise.resolve({ ...rawMember({ id: IDS.bot, name: BOT_NAME }, [IDS.botRole], true), nick: botNickname });
  }
  if (method === RequestMethod.Post && route === `/guilds/${IDS.guild}/channels`) {
    const id = snowflake();
    madeChannels.add(id);
    changedChannels.set(id, { id, guild_id: IDS.guild, type: ChannelType.GuildText, position: 99, permission_overwrites: [], ...(body as object) });
    return Promise.resolve(changedChannels.get(id));
  }
  if (method === RequestMethod.Post && route === '/users/@me/channels') return Promise.resolve(rawDm((body as { recipient_id: string }).recipient_id));
  const changed = /^\/channels\/(\d+)$/.exec(route)?.[1];
  const thread = changed && threads.get(changed);
  if (thread && method === RequestMethod.Patch) {
    const { name = thread.name, ...metadata } = body as { name?: string; archived?: boolean; locked?: boolean };
    const updated = { ...thread, name, thread_metadata: { ...thread.thread_metadata, ...metadata } };
    threads.set(changed, updated);
    return Promise.resolve(updated);
  }
  const made = changed && changedChannels.get(changed);
  if (made && method === RequestMethod.Patch) {
    // As it would be sent, without the fields that are undefined
    changedChannels.set(changed, { ...made, ...(JSON.parse(JSON.stringify(body)) as object) });
    return Promise.resolve(changedChannels.get(changed));
  }
  return undefined;
}

/**
 * The part of Discord's API about messages in channels, kept in the scene's chat: sending, editing, deleting and fetching
 * messages, reactions, and an empty audit log. Anything else isn't handled here.
 */
/** A thread as Discord's API gives it, just started from a message, with the bot in it. */
const rawThread = (id: string, parentId: string, name: string) => ({
  id,
  type: ChannelType.PublicThread,
  guild_id: serverOf(parentId),
  parent_id: parentId,
  name,
  owner_id: IDS.bot,
  last_message_id: null,
  message_count: 0,
  member_count: 1,
  total_message_sent: 0,
  rate_limit_per_user: 0,
  thread_metadata: { archived: false, auto_archive_duration: 10_080, archive_timestamp: new Date().toISOString(), locked: false },
});

function channelRoute(
  chat: Chat,
  method: RequestMethod,
  route: string,
  options: { body?: unknown; query?: URLSearchParams; files?: { name: string; data: unknown; contentType?: string }[] },
) {
  const body = (options.body ?? {}) as MessageBody;
  const webhooks = /^\/channels\/(\d+)\/webhooks$/.exec(route);
  if (webhooks && method === RequestMethod.Get) return Promise.resolve([]);
  if (webhooks) {
    const bot = rawUser({ id: IDS.bot, name: BOT_NAME }, true);
    return Promise.resolve({
      ...body,
      id: snowflake(),
      type: 1,
      guild_id: serverOf(webhooks[1]!),
      channel_id: webhooks[1],
      avatar: null,
      token: 'preview',
      user: bot,
    });
  }
  // A webhook posts as whoever it says, which here are the made-up members, by their names
  const hook = /^\/webhooks\/(\d+)\/preview(?:\/messages\/(\d+))?$/.exec(route);
  if (hook) {
    const [, webhookId, edited] = hook as unknown as [string, string, string | undefined];
    const channelId = options.query?.get('thread_id') ?? IDS.general;
    const { username, ...content } = body as MessageBody & { username?: string };
    const kept = edited ? chat.messages.get(edited) : undefined;
    const id = edited ?? snowflake();
    const authorId = kept?.authorId ?? USERS.find((user) => user.name === username)?.id ?? IDS.otherBot;
    const attachments = { ...kept?.attachments, ...dataUrls(options.files) };
    chat.set(id, { body: { ...kept?.body, ...content }, ephemeral: false, authorId, webhookId, attachments, channelId, edited: Boolean(kept) });
    if (!kept) chat.countInThread(channelId, authorId, content);
    return Promise.resolve(rawMessage(id, chat.messages.get(id)!));
  }
  // A thread started from a message has the message's id, which is how its posts find the message to count them on
  const threadStart = /^\/channels\/(\d+)\/messages\/(\d+)\/threads$/.exec(route);
  if (threadStart && method === RequestMethod.Post) {
    const [, parentId, id] = threadStart as unknown as [string, string, string];
    const name = (options.body as { name?: string } | undefined)?.name ?? 'thread';
    const message = chat.messages.get(id);
    if (message) chat.set(id, { ...message, thread: { name, count: 0 } });
    const thread = rawThread(id, parentId, name);
    threads.set(id, thread);
    if (otherServers.has(parentId)) otherServers.set(id, serverOf(parentId));
    madeChannels.add(id);
    return Promise.resolve(thread);
  }
  const post = /^\/channels\/(\d+)\/messages$/.exec(route);
  if (post && method === RequestMethod.Post) {
    chat.countInThread(post[1]!, IDS.bot, body);
    const id = snowflake();
    const reference = (body as { message_reference?: { message_id?: string; type?: number } }).message_reference;
    const referenced = reference?.message_id ? chat.messages.get(reference.message_id) : undefined;
    // A reference of type 1 forwards the message instead of replying to it
    const isForward = reference?.type === Number(MessageReferenceType.Forward);
    const replyTo = referenced && !isForward ? { authorId: referenced.authorId, content: referenced.body.content ?? '' } : undefined;
    const forward =
      referenced && isForward ? { body: referenced.body, attachments: referenced.attachments, channelId: referenced.channelId ?? IDS.general } : undefined;
    chat.set(id, {
      body,
      ephemeral: false,
      authorId: IDS.bot,
      attachments: dataUrls(options.files),
      channelId: post[1],
      ...(replyTo ? { replyTo } : {}),
      ...(forward ? { forward } : {}),
    });
    return Promise.resolve(rawMessage(id, chat.messages.get(id)!));
  }
  // What was written in direct messages and threads, newest first. Elsewhere it's only for catching up on what was missed while offline,
  // which in a preview is nothing
  if (post && method === RequestMethod.Get) {
    const channelId = post[1]!;
    if (!dms.has(channelId) && !threads.has(channelId)) return Promise.resolve([]);
    const [after, before] = [options.query?.get('after'), options.query?.get('before')];
    const found = [...chat.messages].filter(
      ([id, message]) => message.channelId === channelId && (!after || BigInt(id) > BigInt(after)) && (!before || BigInt(id) < BigInt(before)),
    );
    return Promise.resolve(found.map(([id, message]) => rawMessage(id, message)).reverse());
  }
  const reaction = /^\/channels\/\d+\/messages\/(\d+)\/reactions\/([^/]+)(?:\/(@me|\d+))?$/.exec(route);
  if (reaction) {
    const [, id, emoji, who] = reaction as unknown as [string, string, string, string | undefined];
    const name = decodeURIComponent(emoji);
    if (method === RequestMethod.Get) {
      const users = chat.messages.get(id)?.reactions?.find((candidate) => candidate.emoji === name)?.userIds ?? [];
      return Promise.resolve(users.map(authorOf));
    }
    chat.react(id, name, who === '@me' || !who ? IDS.bot : who, method === RequestMethod.Put);
    return Promise.resolve(undefined);
  }
  const single = /^\/channels\/\d+\/messages\/(\d+)$/.exec(route);
  if (single) {
    const id = single[1]!;
    const message = chat.messages.get(id);
    if (!message) return Promise.reject(new Error(`Unknown message ${id}`));
    if (method === RequestMethod.Get) return Promise.resolve(rawMessage(id, message));
    if (method === RequestMethod.Patch) {
      chat.set(id, { ...message, body: { ...message.body, ...body }, attachments: { ...message.attachments, ...dataUrls(options.files) }, edited: true });
      return Promise.resolve(rawMessage(id, chat.messages.get(id)!));
    }
    if (method === RequestMethod.Delete) {
      chat.remove(id);
      return Promise.resolve(undefined);
    }
  }
  if (/^\/guilds\/\d+\/audit-logs$/.test(route) && method === RequestMethod.Get) {
    return Promise.resolve({
      audit_log_entries: [],
      users: [],
      integrations: [],
      webhooks: [],
      guild_scheduled_events: [],
      threads: [],
      application_commands: [],
      auto_moderation_rules: [],
    });
  }
  return undefined;
}

type MessageCache = { messages: { _add: (data: unknown, cache?: boolean) => Message<true>; cache: Collection<string, Message<true>> } };

/** The discord.js message for a kept one, cached like a message the bot has seen. */
function messageFor(guild: Guild, id: string, message: PreviewMessage): Message<true> {
  const channel = guild.client.channels.cache.get(message.channelId ?? IDS.general) as unknown as MessageCache;
  return channel.messages.cache.get(id) ?? channel.messages._add(rawMessage(id, message), true);
}

const fixture = (userId: string) => USERS.find((user) => user.id === userId) ?? USERS[0]!;

/** A member writes a message in a channel, the general one unless another is given, as a reply to the newest message with some text if given. */
export function memberSays(
  guild: Guild,
  chat: Chat,
  content: string,
  userId: string,
  channelId: string = IDS.general,
  { answers, files = {} }: { answers?: string; files?: Record<string, string> } = {},
): Message<true> {
  const id = snowflake();
  const answered = answers === undefined ? undefined : chat.find(answers, channelId);
  const replyTo = answered && { authorId: chat.messages.get(answered)!.authorId, content: chat.messages.get(answered)!.body.content ?? '' };
  const body = { content, ...(answered ? { message_reference: { type: 0, message_id: answered, channel_id: channelId } } : {}) };
  chat.countInThread(channelId, userId, body);
  chat.set(id, { body, ephemeral: false, authorId: userId, attachments: files, channelId, ...(replyTo ? { replyTo } : {}) });
  return messageFor(guild, id, chat.messages.get(id)!);
}

/** Another bot posts a message, like one with embeds. */
export const otherBotPosts = (chat: Chat, body: MessageBody) =>
  chat.set(snowflake(), { body, ephemeral: false, authorId: IDS.otherBot, attachments: {}, channelId: IDS.general });

/** Use a command from the Apps menu of the newest message with the given text, as the first member unless another is given. */
export function runMessageCommand(
  client: ExtendedClient,
  guild: Guild,
  chat: Chat,
  name: string,
  match: string,
  { userId = USERS[0]!.id, locale = LOCALE }: { userId?: string; locale?: string } = {},
) {
  const id = chat.find(match);
  const raw = {
    ...baseInteraction(InteractionType.ApplicationCommand, userId, locale),
    data: {
      id: snowflake(),
      name,
      type: ApplicationCommandType.Message,
      target_id: id,
      resolved: { messages: { [id]: rawMessage(id, chat.messages.get(id)!) } },
    },
  };
  const interaction = construct<MessageContextMenuCommandInteraction>(MessageContextMenuCommandInteraction, client, raw);
  capture(interaction, chat, client, guild, { ephemeral: false });
  return interaction;
}

/** A member edits their message, the newest with the given text, in any channel unless one is given: the message before and after, for the event. */
export function memberEdits(guild: Guild, chat: Chat, match: string, content: string, channelId?: string): [Message<true>, Message<true>] {
  const id = chat.find(match, channelId);
  const message = messageFor(guild, id, chat.messages.get(id)!);
  // discord.js keeps these two to itself, as it updates messages from Discord's events, which is what this stands in for
  const internals = message as unknown as { _clone: () => Message<true>; _patch: (data: unknown) => void };
  const before = internals._clone();
  internals._patch({ id, content, edited_timestamp: new Date().toISOString() });
  const kept = chat.messages.get(id)!;
  chat.set(id, { ...kept, body: { ...kept.body, content }, edited: true });
  return [before, message];
}

/** A member deletes a message, the newest with the given text, which then is gone from the chat. */
export function memberDeletes(guild: Guild, chat: Chat, match: string, channelId?: string): Message<true> {
  const id = chat.find(match, channelId);
  const message = messageFor(guild, id, chat.messages.get(id)!);
  chat.remove(id);
  return message;
}

/** A member reacts with an emoji to the newest message with the given text. */
export function memberReacts(client: ExtendedClient, guild: Guild, chat: Chat, emoji: string, match: string, userId: string): [MessageReaction, User] {
  const id = chat.find(match);
  chat.react(id, emoji, userId);
  const kept = chat.messages.get(id)!;
  const reactions = messageFor(guild, id, kept).reactions as unknown as { _add: (data: unknown) => MessageReaction };
  const userIds = kept.reactions!.find((reaction) => reaction.emoji === emoji)!.userIds;
  const reaction = reactions._add({
    emoji: { id: null, name: emoji },
    count: userIds.length,
    count_details: { burst: 0, normal: userIds.length },
    me: userIds.includes(IDS.bot),
    me_burst: false,
    burst_colors: [],
  });
  const user = (client.users as unknown as { _add: (data: unknown) => User })._add(rawUser(fixture(userId)));
  for (const reactor of userIds) reaction.users.cache.set(reactor, (client.users as unknown as { _add: (data: unknown) => User })._add(authorOf(reactor)));
  return [reaction, user];
}

/** A member joins the server. */
export const memberJoins = (guild: Guild, userId: string): GuildMember =>
  (guild.members as unknown as { _add: (data: unknown) => GuildMember })._add(rawMember(fixture(userId), rolesOf(userId)));

/** A member leaves the server, and is gone from it until the next scene. */
export function memberLeaves(guild: Guild, userId: string): GuildMember {
  const member = guild.members.cache.get(userId) ?? memberJoins(guild, userId);
  guild.members.cache.delete(userId);
  return member;
}

/** Everyone back on the server, as each scene starts the same. */
export function resetMembers(guild: Guild) {
  givenRoles.clear();
  botNickname = null;
  (guild.members as unknown as { _add: (data: unknown) => GuildMember })._add(rawMember({ id: IDS.bot, name: BOT_NAME }, [IDS.botRole], true));
  for (const user of USERS) memberJoins(guild, user.id);
}

/** The channel a message is in, for handlers given one. */
export const channelOf = (guild: Guild, id: string) => guild.channels.cache.get(id) as TextChannel;

/** A reply's options as the body discord.js would send, with its files as data URLs. */
async function resolve(interaction: Interaction, options: unknown): Promise<{ body: MessageBody; attachments: Record<string, string> }> {
  const payload = MessagePayload.create(interaction, (typeof options === 'string' ? { content: options } : options) as never);
  payload.resolveBody();
  await payload.resolveFiles();
  return { body: payload.body as MessageBody, attachments: dataUrls(payload.files ?? []) };
}

const isEphemeral = (options: unknown) => {
  if (typeof options !== 'object' || options === null) return false;
  const { flags, ephemeral } = options as { flags?: unknown; ephemeral?: boolean };
  if (ephemeral) return true;
  const values = Array.isArray(flags) ? flags : flags === undefined ? [] : [flags];
  return values.some((flag) => flag === MessageFlags.Ephemeral || flag === 'Ephemeral' || (typeof flag === 'number' && (flag & MessageFlags.Ephemeral) !== 0));
};

/** A message object for a kept message, for handlers that use what a reply returns, like its ID. */
function messageObject(_client: ExtendedClient, guild: Guild, id: string, message: PreviewMessage) {
  const channel = guild.client.channels.cache.get(message.channelId ?? IDS.general) as unknown as MessageCache;
  return channel.messages._add(rawMessage(id, message), false);
}

interface Responder {
  /** The message a reply or edit of the reply goes to, once there is one. */
  replyId?: string;
  /** The message the component was on, which update edits. */
  messageId?: string;
  ephemeral: boolean;
  usedBy?: PreviewMessage['usedBy'];
  /** Where it happens, when not in the channel the commands are used in. */
  channelId?: string;
}

/** Make an interaction keep its replies in the chat instead of sending them. */
function capture(interaction: Interaction, chat: Chat, client: ExtendedClient, guild: Guild, state: Responder) {
  const target = interaction as unknown as Record<string, unknown> & { replied: boolean; deferred: boolean; ephemeral: boolean | null };
  const write = async (id: string, options: unknown, ephemeral: boolean, edited = false) => {
    const { body, attachments } = await resolve(interaction, options);
    const previous = chat.messages.get(id);
    const message: PreviewMessage = {
      body: previous && edited ? { ...previous.body, ...body } : body,
      ephemeral,
      authorId: IDS.bot,
      usedBy: previous?.usedBy ?? (state.replyId === id ? state.usedBy : undefined),
      attachments: { ...previous?.attachments, ...attachments },
      edited: edited || (previous?.edited ?? false),
      channelId: previous?.channelId ?? state.channelId,
      reactions: previous?.reactions,
    };
    chat.set(id, message);
    return messageObject(client, guild, id, message);
  };

  target.deferReply = (options?: unknown) => {
    state.replyId = snowflake();
    state.ephemeral = isEphemeral(options);
    target.deferred = true;
    target.ephemeral = state.ephemeral;
    chat.set(state.replyId, {
      body: { content: `*${BOT_NAME} is thinking...*` },
      ephemeral: state.ephemeral,
      authorId: IDS.bot,
      usedBy: state.usedBy,
      attachments: {},
      channelId: state.channelId,
    });
    return Promise.resolve();
  };
  target.reply = async (options: unknown) => {
    state.replyId = snowflake();
    state.ephemeral = isEphemeral(options);
    target.replied = true;
    target.ephemeral = state.ephemeral;
    return write(state.replyId, options, state.ephemeral);
  };
  target.editReply = async (options: unknown) => {
    // After deferUpdate, the reply is the message the component was on
    const id = state.replyId ?? state.messageId!;
    target.replied = true;
    return write(id, options, state.ephemeral, id === state.messageId);
  };
  target.followUp = async (options: unknown) => write(snowflake(), options, isEphemeral(options));
  target.deferUpdate = () => {
    state.replyId = state.messageId;
    target.deferred = true;
    return Promise.resolve();
  };
  target.update = async (options: unknown) => {
    state.replyId = state.messageId;
    target.replied = true;
    return write(state.messageId!, options, chat.messages.get(state.messageId!)?.ephemeral ?? false, true);
  };
  target.fetchReply = () => Promise.resolve(messageObject(client, guild, state.replyId!, chat.messages.get(state.replyId!)!));
  target.deleteReply = () => {
    if (state.replyId) chat.messages.delete(state.replyId);
    return Promise.resolve();
  };
  target.showModal = (modal: { toJSON?: () => unknown }) => {
    target.replied = true;
    const data = (modal.toJSON?.() ?? modal) as APIModalInteractionResponseCallbackData;
    chat.set(snowflake(), {
      body: {},
      modal: data,
      modalFrom: state.messageId,
      channelId: state.channelId,
      ephemeral: false,
      authorId: IDS.bot,
      attachments: {},
    });
    return Promise.resolve();
  };
}

const baseInteraction = (type: InteractionType, userId: string, locale: string, channelId: string = IDS.general) => {
  const user = USERS.find((candidate) => candidate.id === userId) ?? USERS[0]!;
  const base = { id: snowflake(), application_id: IDS.bot, type, token: 'preview', version: 1, locale, entitlements: [], app_permissions: ALL };
  if (dms.has(channelId)) {
    const channel = { id: channelId, type: ChannelType.DM };
    return { ...base, user: rawUser(user), channel_id: channelId, channel, authorizing_integration_owners: { 0: '0' }, context: 1 };
  }
  return {
    ...base,
    guild_locale: LOCALE,
    guild_id: IDS.guild,
    channel_id: channelId,
    channel: { id: channelId, type: ChannelType.GuildText, name: 'general', guild_id: IDS.guild },
    member: { ...rawMember(user, rolesOf(userId)), permissions: ALL },
    authorizing_integration_owners: { 0: IDS.guild },
    context: 0,
  };
};

/** The options of a command's subcommand, for the types of the values given. */
function optionTypes(definition: RESTPostAPIChatInputApplicationCommandsJSONBody, path: string[]): APIApplicationCommandOption[] {
  let options: APIApplicationCommandOption[] = definition.options ?? [];
  for (const name of path) {
    const next = options.find((option) => option.name === name);
    options = next && 'options' in next ? (next.options ?? []) : [];
  }
  return options;
}

/** Run a slash command, like `/giveaway list`, with option values by name, as the first member unless another is given. */
export function runCommand(
  client: ExtendedClient,
  guild: Guild,
  chat: Chat,
  input: string,
  values: Record<string, string | number | boolean> = {},
  { userId = USERS[0]!.id, locale = LOCALE, channelId }: { userId?: string; locale?: string; channelId?: string } = {},
) {
  const [name, ...path] = input.replace(/^\//, '').split(' ');
  const command = client.commands.get(name!);
  if (!command) throw new Error(`There's no command /${name}`);
  const definition = command.options.data.toJSON() as RESTPostAPIChatInputApplicationCommandsJSONBody;

  const resolved: { users: Record<string, unknown>; members: Record<string, unknown>; channels: Record<string, unknown>; roles: Record<string, unknown> } = {
    users: {},
    members: {},
    channels: {},
    roles: {},
  };
  const options = optionTypes(definition, path);
  const given = Object.entries(values).map(([key, value]) => {
    const option = options.find((candidate) => candidate.name === key);
    if (!option) throw new Error(`/${input.replace(/^\//, '')} has no option ${key}`);
    if (option.type === ApplicationCommandOptionType.User) {
      const user = USERS.find((candidate) => candidate.id === value) ?? { id: String(value), name: 'Someone' };
      resolved.users[user.id] = rawUser(user);
      // Discord leaves the user out of a resolved member, as it's in the users
      const member: Partial<ReturnType<typeof rawMember>> = rawMember(user, []);
      delete member.user;
      resolved.members[user.id] = { ...member, permissions: '0' };
    }
    if (option.type === ApplicationCommandOptionType.Channel) {
      const channel = guild.channels.cache.get(String(value));
      resolved.channels[String(value)] = { id: String(value), type: ChannelType.GuildText, name: channel?.name ?? 'channel', permissions: ALL };
    }
    if (option.type === ApplicationCommandOptionType.Role) {
      const role = guild.roles.cache.get(String(value));
      resolved.roles[String(value)] = {
        id: String(value),
        name: role?.name ?? 'role',
        permissions: '0',
        position: 1,
        colors: { primary_color: role?.colors.primaryColor ?? 0, secondary_color: null, tertiary_color: null },
        hoist: false,
        managed: false,
        mentionable: true,
        flags: 0,
      };
    }
    return { name: key, type: option.type, value };
  });

  // The subcommand and its group wrap the values, like Discord sends them
  let wrapped: unknown[] = given;
  const kinds = [...path].map((part, index) => ({
    part,
    type: index === path.length - 1 ? ApplicationCommandOptionType.Subcommand : ApplicationCommandOptionType.SubcommandGroup,
  }));
  for (const { part, type } of kinds.reverse()) wrapped = [{ name: part, type, options: wrapped }];

  const interaction = construct<ChatInputCommandInteraction>(ChatInputCommandInteraction, client, {
    ...baseInteraction(InteractionType.ApplicationCommand, userId, locale, channelId),
    data: { id: snowflake(), name, type: 1, guild_id: IDS.guild, options: wrapped, resolved },
  });
  const state: Responder = { ephemeral: false, channelId, usedBy: { userId, command: [name, ...path].join(' ') } };
  capture(interaction, chat, client, guild, state);
  return interaction;
}

/** What a command's option suggests while it's being typed, and what the chat input shows about it. */
export interface Suggestions {
  interaction: AutocompleteInteraction;
  description: string;
  /** How many of the command's other options aren't in the input, which Discord shows after it as "+N more". */
  more: number;
  /** The suggestions the handler answered with, by name, once it has. */
  choices: string[];
}

/**
 * Type into an option with suggestions, like `/pokedex`'s `pokemon`, as the first member unless another is given: an interaction
 * like the one Discord sends then, whose answer is kept in the returned choices instead of being sent.
 */
export function autocomplete(
  client: ExtendedClient,
  input: string,
  name: string,
  value: string,
  { userId = USERS[0]!.id, locale = LOCALE }: { userId?: string; locale?: string } = {},
): Suggestions {
  const [commandName, ...path] = input.replace(/^\//, '').split(' ');
  const command = client.commands.get(commandName!);
  if (!command) throw new Error(`There's no command /${commandName}`);
  const definition = command.options.data.toJSON() as RESTPostAPIChatInputApplicationCommandsJSONBody;
  const options = optionTypes(definition, path);
  const option = options.find((candidate) => candidate.name === name);
  if (!option || !('autocomplete' in option) || !option.autocomplete) throw new Error(`/${input.replace(/^\//, '')} has no option ${name} with suggestions`);

  let wrapped: unknown[] = [{ name, type: option.type, value, focused: true }];
  for (const [index, part] of [...path.entries()].reverse()) {
    const type = index === path.length - 1 ? ApplicationCommandOptionType.Subcommand : ApplicationCommandOptionType.SubcommandGroup;
    wrapped = [{ name: part, type, options: wrapped }];
  }
  const interaction = construct<AutocompleteInteraction>(AutocompleteInteraction, client, {
    ...baseInteraction(InteractionType.ApplicationCommandAutocomplete, userId, locale),
    data: { id: snowflake(), name: commandName, type: ApplicationCommandType.ChatInput, guild_id: IDS.guild, options: wrapped },
  });
  const suggestions: Suggestions = { interaction, description: option.description, more: options.length - 1, choices: [] };
  interaction.respond = (choices) => {
    suggestions.choices = choices.map((choice) => choice.name);
    return Promise.resolve();
  };
  return suggestions;
}

const SELECT_KINDS = new Set<number>([
  ComponentType.StringSelect,
  ComponentType.UserSelect,
  ComponentType.RoleSelect,
  ComponentType.ChannelSelect,
  ComponentType.MentionableSelect,
]);

type Clickable = {
  type: number;
  custom_id?: string;
  label?: string;
  components?: Clickable[];
  accessory?: Clickable;
  options?: { label: string; value: string }[];
};

/** Every component in a message, in order, with the ones inside containers, sections and rows. */
function* walk(components: Clickable[]): Generator<Clickable> {
  for (const component of components) {
    yield component;
    if (component.components) yield* walk(component.components);
    if (component.accessory) yield component.accessory;
  }
}

/** Find a button or select on a message by its label, placeholder or the start of its custom ID. Disabled ones can't be pressed. */
export function findComponent(chat: Chat, match: string, type: 'button' | 'select', messageId?: string) {
  const ids = messageId ? [messageId] : [...chat.messages.keys()].reverse();
  for (const id of ids) {
    const message = chat.messages.get(id)!;
    for (const component of walk(message.body.components ?? [])) {
      const isButton = component.type === Number(ComponentType.Button);
      const isSelect = SELECT_KINDS.has(component.type);
      if ((type === 'button' ? !isButton : !isSelect) || !component.custom_id || (component as { disabled?: boolean }).disabled) continue;
      const placeholder = (component as { placeholder?: string }).placeholder;
      if (component.label === match || placeholder === match || component.custom_id.startsWith(match)) return { messageId: id, component };
    }
  }
  throw new Error(`No ${type} "${match}" on the messages`);
}

const SELECT_TYPES = {
  [ComponentType.StringSelect]: StringSelectMenuInteraction,
  [ComponentType.UserSelect]: UserSelectMenuInteraction,
  [ComponentType.RoleSelect]: RoleSelectMenuInteraction,
  [ComponentType.ChannelSelect]: ChannelSelectMenuInteraction,
} as Record<number, unknown>;

/** Press a button, or pick values in a select, on a message the steps left, as the first member unless another is given. */
export function useComponent(
  client: ExtendedClient,
  guild: Guild,
  chat: Chat,
  found: ReturnType<typeof findComponent>,
  { values = [], userId = USERS[0]!.id, locale = LOCALE }: { values?: string[]; userId?: string; locale?: string } = {},
) {
  const message = chat.messages.get(found.messageId)!;
  const raw = {
    ...baseInteraction(InteractionType.MessageComponent, userId, locale, message.channelId),
    message: {
      id: found.messageId,
      channel_id: message.channelId ?? IDS.general,
      ...(dms.has(message.channelId ?? '') ? {} : { guild_id: IDS.guild }),
      author: rawUser({ id: IDS.bot, name: BOT_NAME }, true),
      content: message.body.content ?? '',
      components: message.body.components ?? [],
      embeds: [],
      attachments: [],
      flags: message.body.flags ?? 0,
      timestamp: new Date().toISOString(),
      edited_timestamp: null,
      tts: false,
      mention_everyone: false,
      mentions: [],
      mention_roles: [],
      pinned: false,
      type: message.usedBy ? 20 : 0,
      interaction_metadata: message.usedBy
        ? { id: snowflake(), type: 2, user: rawUser(USERS.find((user) => user.id === message.usedBy!.userId) ?? USERS[0]!), authorizing_integration_owners: {} }
        : undefined,
    },
    data: { custom_id: found.component.custom_id, component_type: found.component.type, values, resolved: { users: {}, members: {}, roles: {}, channels: {} } },
  };
  const type = found.component.type === Number(ComponentType.Button) ? ButtonInteraction : SELECT_TYPES[found.component.type];
  const interaction = construct<ButtonInteraction | StringSelectMenuInteraction>(type, client, raw);
  capture(interaction, chat, client, guild, { messageId: found.messageId, ephemeral: message.ephemeral, channelId: message.channelId });
  return interaction;
}

/**
 * Send the form a step opened, with what's typed into its fields by custom ID, as the first member unless another is given. A form
 * opened from a button or select comes from that message, which it can update, like Discord does.
 */
/**
 * The fields of a form as Discord sends them, each in its label, with what a step typed or picked, by custom ID. A field the step leaves out
 * keeps what the form showed, like a select's default, as if it was left as it was. Text and lists of values are given as text, values
 * separated by commas, and a checkbox as `true` or `false`. Nothing is uploaded, so pictures in previews are links.
 */
function formFields(guild: Guild, modal: APIModalInteractionResponseCallbackData, fields: Record<string, string>) {
  const resolved: { roles: Record<string, unknown>; channels: Record<string, unknown> } = { roles: {}, channels: {} };
  const list = (given: string | undefined, defaults: string[]) => (given === undefined ? defaults : given.split(',').filter(Boolean));
  /** A field of the form as it's sent, in its label. */
  type SentField = { type: ComponentType.Label; component: { type: ComponentType; custom_id: string; value?: string | boolean | null; values?: string[] } };
  const components = modal.components.flatMap((row): SentField[] => {
    if (row.type !== ComponentType.Label) return [];
    const field = row.component;
    const given = fields[field.custom_id];
    switch (field.type) {
      case ComponentType.TextInput:
        return [{ type: row.type, component: { type: field.type, custom_id: field.custom_id, value: given ?? field.value ?? '' } }];
      case ComponentType.Checkbox:
        return [
          {
            type: row.type,
            component: { type: field.type, custom_id: field.custom_id, value: given === undefined ? (field.default ?? false) : given === 'true' },
          },
        ];
      case ComponentType.RadioGroup: {
        const value = given ?? field.options.find((option) => option.default)?.value ?? null;
        return [{ type: row.type, component: { type: field.type, custom_id: field.custom_id, value } }];
      }
      case ComponentType.StringSelect:
      case ComponentType.CheckboxGroup: {
        const values = list(
          given,
          field.options.filter((option) => option.default).map((option) => option.value),
        );
        return [{ type: row.type, component: { type: field.type, custom_id: field.custom_id, values } }];
      }
      case ComponentType.RoleSelect:
      case ComponentType.ChannelSelect: {
        const values = list(given, field.default_values?.map((value) => value.id) ?? []);
        for (const id of values) {
          if (field.type === ComponentType.ChannelSelect) {
            resolved.channels[id] = { id, type: ChannelType.GuildText, name: guild.channels.cache.get(id)?.name ?? 'channel', permissions: ALL };
          } else {
            const role = guild.roles.cache.get(id);
            resolved.roles[id] = {
              id,
              name: role?.name ?? 'role',
              permissions: '0',
              position: 1,
              colors: { primary_color: role?.colors.primaryColor ?? 0, secondary_color: null, tertiary_color: null },
              hoist: false,
              managed: false,
              mentionable: true,
              flags: 0,
            };
          }
        }
        return [{ type: row.type, component: { type: field.type, custom_id: field.custom_id, values } }];
      }
      default:
        // Uploads and the selects of members, which previews don't fill in
        return [{ type: row.type, component: { type: field.type, custom_id: field.custom_id, values: [] } }];
    }
  });
  return { components, resolved };
}

export function submitForm(
  client: ExtendedClient,
  guild: Guild,
  chat: Chat,
  form: PreviewMessage,
  fields: Record<string, string>,
  { userId = USERS[0]!.id, locale = LOCALE }: { userId?: string; locale?: string } = {},
) {
  const modal = form.modal!;
  const from = form.modalFrom ? chat.messages.get(form.modalFrom) : undefined;
  const raw = {
    ...baseInteraction(InteractionType.ModalSubmit, userId, locale, form.channelId),
    // discord.js checks whether the message exists, which a form opened by a command doesn't have
    ...(form.modalFrom && from
      ? {
          message: {
            id: form.modalFrom,
            channel_id: from.channelId ?? IDS.general,
            ...(dms.has(from.channelId ?? '') ? {} : { guild_id: IDS.guild }),
            author: rawUser({ id: IDS.bot, name: BOT_NAME }, true),
            content: from.body.content ?? '',
            components: from.body.components ?? [],
            embeds: [],
            attachments: [],
            flags: from.body.flags ?? 0,
            timestamp: new Date().toISOString(),
            edited_timestamp: null,
            tts: false,
            mention_everyone: false,
            mentions: [],
            mention_roles: [],
            pinned: false,
            type: 0,
          },
        }
      : {}),
    data: { custom_id: modal.custom_id, ...formFields(guild, modal, fields) },
  };
  const interaction = construct<ModalSubmitInteraction>(ModalSubmitInteraction, client, raw);
  capture(interaction, chat, client, guild, { messageId: form.modalFrom, ephemeral: from?.ephemeral ?? false, channelId: form.channelId });
  return interaction;
}

export { Collection };
