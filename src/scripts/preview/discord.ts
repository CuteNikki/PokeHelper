import { RequestMethod } from '@discordjs/rest';
import {
  ApplicationCommandOptionType,
  ButtonInteraction,
  ChannelSelectMenuInteraction,
  ChannelType,
  ChatInputCommandInteraction,
  ClientApplication,
  ClientUser,
  Collection,
  ComponentType,
  InteractionType,
  MessageFlags,
  MessagePayload,
  PermissionsBitField,
  RoleSelectMenuInteraction,
  StringSelectMenuInteraction,
  UserSelectMenuInteraction,
  type APIApplicationCommandOption,
  type APIModalInteractionResponseCallbackData,
  type Guild,
  type Interaction,
  type RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';

import { ExtendedClient } from 'classes/base/client';

import type { MessageBody } from './components';
import type { Names } from './markdown';
import type { PreviewMessage } from './page';

/**
 * A Discord without Discord, for the message previews: a client that never logs in, a made-up server, and interactions built
 * from the same data Discord sends, whose replies are kept instead of sent. Anything else that would reach Discord fails.
 */

/** Fixed made-up IDs, so the pictures stay the same between runs. Snowflakes from 2024, which only matters for default avatars. */
export const IDS = {
  bot: '1240000000000000001',
  guild: '1240000000000000100',
  everyone: '1240000000000000100',
  botRole: '1240000000000000101',
  general: '1240000000000000200',
  giveaways: '1240000000000000201',
  counting: '1240000000000000202',
  logs: '1240000000000000203',
} as const;

export interface FixtureUser {
  id: string;
  name: string;
  /** The color of their highest role, for their name. */
  color?: string;
}

/** The members of the made-up server. The first one uses the commands. */
export const USERS: FixtureUser[] = [
  { id: '1240000000000001001', name: 'Alex', color: '#e91e63' },
  { id: '1240000000000001002', name: 'Sam', color: '#3498db' },
  { id: '1240000000000001003', name: 'Robin' },
  { id: '1240000000000001004', name: 'Kim' },
  { id: '1240000000000001005', name: 'Jo' },
];

const CHANNELS = [
  { id: IDS.general, name: 'general' },
  { id: IDS.giveaways, name: 'giveaways' },
  { id: IDS.counting, name: 'counting' },
  { id: IDS.logs, name: 'logs' },
];

const BOT_NAME = 'Poke Helper';
/** The role color the bot's name has in Discord. */
const BOT_COLOR = '#1abc9c';

const ALL = PermissionsBitField.All.toString();

let nextId = 1250000000000000000n;
/** A new made-up snowflake for messages and interactions. */
export const snowflake = () => (nextId++).toString();

/** discord.js keeps its constructors to itself, as only it builds these from Discord's data, which is what this does too. */
const construct = <T>(type: unknown, ...args: unknown[]): T => Reflect.construct(type as new (...args: unknown[]) => T, args);

const rawUser = (user: FixtureUser | { id: string; name: string }, bot = false) => ({
  id: user.id,
  username: user.name.toLowerCase().replaceAll(' ', ''),
  global_name: user.name,
  discriminator: '0',
  avatar: null,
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

/** The commands as Discord would list them once registered, with their made-up IDs. */
let registeredCommands: unknown[] = [];

/** Register the commands with the made-up Discord, by name with their IDs. */
export function registerCommands(client: ExtendedClient, ids: Map<string, string>) {
  registeredCommands = [...client.commands.values()]
    .filter((command) => !command.options.devOnly)
    .map((command) => ({ ...command.options.data.toJSON(), id: ids.get(command.options.data.name), application_id: IDS.bot, version: '1' }));
}

/** A client that has never logged in, with a made-up bot user and server. Nothing it does reaches Discord. */
export function createClient(): { client: ExtendedClient; guild: Guild } {
  // The preview never logs in, and without a token Discord can't be reached even by mistake
  delete process.env.DISCORD_TOKEN;
  const client = new ExtendedClient({ intents: [] });
  client.rest.request = (options) => {
    // The registered commands are known here, as made up by the preview, like the help menu asks for them
    const method = options.method ?? RequestMethod.Get;
    if (method === RequestMethod.Get && options.fullRoute === `/applications/${IDS.bot}/commands`) return Promise.resolve(registeredCommands);
    // The made-up members, like when a command checks that someone is on the server
    const member = /^\/guilds\/\d+\/members\/(\d+)$/.exec(options.fullRoute)?.[1];
    const user = /^\/users\/(\d+)$/.exec(options.fullRoute)?.[1];
    const fixture = USERS.find((candidate) => candidate.id === (member ?? user));
    if (method === RequestMethod.Get && fixture) return Promise.resolve(member ? rawMember(fixture, []) : rawUser(fixture));
    return Promise.reject(new Error(`The preview doesn't talk to Discord (${options.method ?? 'GET'} ${options.fullRoute})`));
  };

  client.user = construct<ClientUser>(ClientUser, client, rawUser({ id: IDS.bot, name: BOT_NAME }, true));
  client.application = construct<ClientApplication>(ClientApplication, client, { id: IDS.bot, name: BOT_NAME, flags: 0, icon: null, description: '' });

  const guild = (client.guilds as unknown as { _add: (data: unknown) => Guild })._add({
    id: IDS.guild,
    name: 'Preview Server',
    icon: null,
    owner_id: USERS[0]!.id,
    afk_timeout: 300,
    verification_level: 1,
    default_message_notifications: 0,
    explicit_content_filter: 0,
    mfa_level: 0,
    nsfw_level: 0,
    premium_tier: 0,
    preferred_locale: 'en-US',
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
        id: IDS.botRole,
        name: BOT_NAME,
        permissions: ALL,
        position: 1,
        colors: { primary_color: 0x1abc9c, secondary_color: null, tertiary_color: null },
        hoist: false,
        managed: true,
        mentionable: false,
        flags: 0,
      },
    ],
    channels: CHANNELS.map((channel, position) => ({
      id: channel.id,
      type: ChannelType.GuildText,
      name: channel.name,
      position,
      permission_overwrites: [],
      guild_id: IDS.guild,
      nsfw: false,
    })),
    members: [rawMember({ id: IDS.bot, name: BOT_NAME }, [IDS.botRole], true), ...USERS.map((user) => rawMember(user, []))],
  });

  return { client, guild };
}

/** What mentions in the messages stand for: the server's members, channels and roles, and the command IDs. */
export function namesOf(guild: Guild, commands: Map<string, string>, emojis: Record<string, string>): Names {
  const users: Names['users'] = { [IDS.bot]: { name: BOT_NAME, color: BOT_COLOR, bot: true } };
  for (const user of USERS) users[user.id] = { name: user.name, color: user.color };
  return {
    users,
    channels: Object.fromEntries(guild.channels.cache.map((channel) => [channel.id, channel.name])),
    roles: Object.fromEntries(guild.roles.cache.map((role) => [role.id, { name: role.name, color: role.colors.primaryColor ? role.hexColor : undefined }])),
    commands: Object.fromEntries([...commands].map(([name, id]) => [id, name])),
    emojis,
    locale: 'en-GB',
    timeZone: 'Europe/Berlin',
  };
}

/** The messages a run of steps left, in order, by ID, as Discord would show them. */
export class Chat {
  messages = new Map<string, PreviewMessage>();
  /** The messages the current step sent or changed, which its picture shows. */
  touched = new Set<string>();

  set(id: string, message: PreviewMessage) {
    this.messages.set(id, message);
    this.touched.add(id);
  }

  /** Start a step: what it shows is only what it changes. */
  beginStep() {
    this.touched.clear();
    // A form closes once the next step starts, by being sent or cancelled
    for (const [id, message] of this.messages) if (message.modal) this.messages.delete(id);
  }

  shown(): PreviewMessage[] {
    return [...this.touched].map((id) => this.messages.get(id)!);
  }
}

/** A reply's options as the body discord.js would send, with its files as data URLs. */
async function resolve(interaction: Interaction, options: unknown): Promise<{ body: MessageBody; attachments: Record<string, string> }> {
  const payload = MessagePayload.create(interaction, (typeof options === 'string' ? { content: options } : options) as never);
  payload.resolveBody();
  await payload.resolveFiles();
  const attachments: Record<string, string> = {};
  for (const file of payload.files ?? []) {
    const data = file.data as Buffer | Uint8Array | string;
    const type = file.contentType ?? (file.name.endsWith('.gif') ? 'image/gif' : 'image/png');
    attachments[file.name] = `data:${type};base64,${Buffer.from(data as Uint8Array).toString('base64')}`;
  }
  return { body: payload.body as MessageBody, attachments };
}

const isEphemeral = (options: unknown) => {
  if (typeof options !== 'object' || options === null) return false;
  const { flags, ephemeral } = options as { flags?: unknown; ephemeral?: boolean };
  if (ephemeral) return true;
  const values = Array.isArray(flags) ? flags : flags === undefined ? [] : [flags];
  return values.some((flag) => flag === MessageFlags.Ephemeral || flag === 'Ephemeral' || (typeof flag === 'number' && (flag & MessageFlags.Ephemeral) !== 0));
};

/** A message object for a kept message, for handlers that use what a reply returns, like its ID. */
function messageObject(client: ExtendedClient, guild: Guild, id: string, message: PreviewMessage) {
  const channel = guild.channels.cache.get(IDS.general)!;
  return (channel as unknown as { messages: { _add: (data: unknown, cache?: boolean) => unknown } }).messages._add(
    {
      id,
      channel_id: channel.id,
      guild_id: guild.id,
      author: rawUser({ id: message.authorId, name: BOT_NAME }, true),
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
      type: 0,
    },
    false,
  );
}

interface Responder {
  /** The message a reply or edit of the reply goes to, once there is one. */
  replyId?: string;
  /** The message the component was on, which update edits. */
  messageId?: string;
  ephemeral: boolean;
  usedBy?: PreviewMessage['usedBy'];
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
    const data = (modal.toJSON?.() ?? modal) as APIModalInteractionResponseCallbackData;
    chat.set(snowflake(), { body: {}, modal: data, ephemeral: false, authorId: IDS.bot, attachments: {} });
    return Promise.resolve();
  };
}

const baseInteraction = (type: InteractionType, userId: string, locale: string) => {
  const user = USERS.find((candidate) => candidate.id === userId) ?? USERS[0]!;
  return {
    id: snowflake(),
    application_id: IDS.bot,
    type,
    token: 'preview',
    version: 1,
    locale,
    guild_locale: 'en-US',
    guild_id: IDS.guild,
    channel_id: IDS.general,
    channel: { id: IDS.general, type: ChannelType.GuildText, name: 'general', guild_id: IDS.guild },
    member: { ...rawMember(user, []), permissions: ALL },
    app_permissions: ALL,
    entitlements: [],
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
  { userId = USERS[0]!.id, locale = 'en-US' }: { userId?: string; locale?: string } = {},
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
    ...baseInteraction(InteractionType.ApplicationCommand, userId, locale),
    data: { id: snowflake(), name, type: 1, guild_id: IDS.guild, options: wrapped, resolved },
  });
  const state: Responder = { ephemeral: false, usedBy: { userId, command: [name, ...path].join(' ') } };
  capture(interaction, chat, client, guild, state);
  return interaction;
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

/** Find a button or select on a message by its label, placeholder or the start of its custom ID. */
export function findComponent(chat: Chat, match: string, type: 'button' | 'select', messageId?: string) {
  const ids = messageId ? [messageId] : [...chat.messages.keys()].reverse();
  for (const id of ids) {
    const message = chat.messages.get(id)!;
    for (const component of walk(message.body.components ?? [])) {
      const isButton = component.type === Number(ComponentType.Button);
      const isSelect = SELECT_KINDS.has(component.type);
      if ((type === 'button' ? !isButton : !isSelect) || !component.custom_id) continue;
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
  { values = [], userId = USERS[0]!.id, locale = 'en-US' }: { values?: string[]; userId?: string; locale?: string } = {},
) {
  const message = chat.messages.get(found.messageId)!;
  const raw = {
    ...baseInteraction(InteractionType.MessageComponent, userId, locale),
    message: {
      id: found.messageId,
      channel_id: IDS.general,
      guild_id: IDS.guild,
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
  capture(interaction, chat, client, guild, { messageId: found.messageId, ephemeral: message.ephemeral });
  return interaction;
}

export { Collection };
