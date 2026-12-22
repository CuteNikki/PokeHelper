import { ApplicationCommandPermissionType, ApplicationCommandType } from 'discord.js';

import type { Access } from 'api/access';
import { asBoolean, asFields, asOneOf, asSnowflake, asUniqueList, SNOWFLAKE } from 'api/content';
import { ApiError } from 'api/error';
import { membersOf } from 'api/people';
import type { ChangeValue, CommandInfo, CommandOverwrite, CommandsAnswer, CommandTargetType, MemberSearchAnswer } from 'api/types';

import { getTagsWithCommand } from 'database/tags';

import { RecentCache } from 'utility/cache';
import { changeValueOf, diffSettings, recordChange } from 'utility/history';
import { tagCommandBody } from 'utility/tagCommands';

/** How long the bot's commands are kept, as they only change when they're registered again. */
const COMMANDS_LIFETIME = 10 * 60 * 1000;
/** The most permissions Discord takes for a command. */
const MAX_OVERWRITES = 100;
/** How many members a search finds at most, which is what fits in the list to pick from. */
const SEARCH_LIMIT = 10;

const KINDS: Partial<Record<ApplicationCommandType, CommandInfo['kind']>> = {
  [ApplicationCommandType.ChatInput]: 'slash',
  [ApplicationCommandType.User]: 'user',
  [ApplicationCommandType.Message]: 'message',
};
const TARGETS: Record<ApplicationCommandPermissionType, CommandTargetType> = {
  [ApplicationCommandPermissionType.Role]: 'role',
  [ApplicationCommandPermissionType.User]: 'user',
  [ApplicationCommandPermissionType.Channel]: 'channel',
};

const commands = new RecentCache<CommandInfo[]>(1, COMMANDS_LIFETIME);

/** The bot's commands everywhere, slash commands first, then menus, each by name. The developers' own aren't among them. */
const loadCommands = (access: Access) =>
  commands.get('all', async () => {
    const fetched = await access.guild.client.application.commands.fetch();
    return fetched
      .filter((command) => KINDS[command.type])
      .map((command) => ({
        id: command.id,
        name: command.name,
        kind: KINDS[command.type]!,
        description: command.description,
        defaultPermissions: command.defaultMemberPermissions?.toArray() ?? null,
      }))
      .toSorted((a, b) => Number(a.kind !== 'slash') - Number(b.kind !== 'slash') || a.name.localeCompare(b.name, 'en'));
  });

/** The commands of the server's tags, which are only there. */
const loadTagCommands = async (guildId: string): Promise<CommandInfo[]> =>
  (await getTagsWithCommand(guildId)).flatMap(({ name, commandId }) =>
    commandId ? [{ id: commandId, name, kind: 'slash', description: tagCommandBody(name).description, defaultPermissions: null }] : [],
  );

/** All commands the server has, its tags' own after the bot's slash commands. */
async function commandsHere(access: Access): Promise<CommandInfo[]> {
  const [list, tags] = await Promise.all([loadCommands(access), loadTagCommands(access.guild.id)]);
  const menus = list.findIndex(({ kind }) => kind !== 'slash');
  return menus === -1 ? [...list, ...tags] : list.toSpliced(menus, 0, ...tags);
}

/** The bot's commands and who may use them on the server, read fresh from Discord, as anyone can change them there too. */
export async function getCommandPermissions(access: Access): Promise<CommandsAnswer> {
  const { guild, member } = access;
  const [list, fetched] = await Promise.all([
    commandsHere(access).catch(() => {
      throw new ApiError('unavailable');
    }),
    guild.commands.permissions.fetch({}).catch(() => {
      throw new ApiError('unavailable');
    }),
  ]);
  const overwrites: Record<string, CommandOverwrite[]> = {};
  for (const [commandId, permissions] of fetched) {
    overwrites[commandId] = permissions.map((permission) => ({ id: permission.id, type: TARGETS[permission.type], allow: permission.permission }));
  }
  const userIds = Object.values(overwrites).flatMap((list) => list.filter((entry) => entry.type === 'user').map((entry) => entry.id));
  return {
    applicationId: guild.client.application.id,
    everyoneId: guild.id,
    allChannelsId: (BigInt(guild.id) - 1n).toString(),
    commands: list,
    overwrites,
    people: await membersOf(guild, userIds),
    canManageRoles: member.permissions.has('ManageRoles'),
    limit: MAX_OVERWRITES,
  };
}

/** The members whose names start with the text, or whose ID it is, to give their own permissions for commands. */
export async function searchMembers(access: Access, search: string | null): Promise<MemberSearchAnswer> {
  const text = (search ?? '').trim().slice(0, 100);
  if (!text) return { members: [] };
  const { guild } = access;
  if (SNOWFLAKE.test(text)) return { members: (await membersOf(guild, [text])).filter((person) => person.isMember) };
  const found = await guild.members.search({ query: text, limit: SEARCH_LIMIT }).catch(() => {
    throw new ApiError('unavailable');
  });
  return { members: await membersOf(guild, [...found.keys()]) };
}

const asOverwrite = (value: unknown): CommandOverwrite => {
  const fields = asFields(value);
  return { id: asSnowflake(fields.id), type: asOneOf(Object.values(TARGETS))(fields.type), allow: asBoolean(fields.allow) };
};
const asOverwrites = asUniqueList(asOverwrite, MAX_OVERWRITES, (entry) => entry.id);

/**
 * Note in the server's history who may use a command now, or all of them by the application's ID, after the dashboard changed it at
 * Discord with someone's own token, which the bot doesn't see. Allowed and not allowed are each a list, so what was added or taken out shows.
 */
export async function noteCommandPermissions(access: Access, commandId: string, body: unknown): Promise<null> {
  const { guild } = access;
  const sent = asFields(body);
  const [before, after] = [asOverwrites(sent.before), asOverwrites(sent.after)];
  const command = commandId === guild.client.application.id ? null : (await commandsHere(access)).find((entry) => entry.id === commandId);
  if (command === undefined) throw new ApiError('notFound');
  const allChannelsId = (BigInt(guild.id) - 1n).toString();
  // All channels has no channel of its own, so the dashboard names it
  const valueOf = (id: string): ChangeValue => (id === allChannelsId ? { kind: 'channel', id, name: null } : changeValueOf(guild, id));
  const lists = (overwrites: CommandOverwrite[]) => ({
    allowed: overwrites.filter((entry) => entry.allow).map((entry) => entry.id),
    notAllowed: overwrites.filter((entry) => !entry.allow).map((entry) => entry.id),
  });
  const fields = diffSettings(guild, lists(before), lists(after)).map((field) => ({
    ...field,
    before: { kind: 'list' as const, items: (lists(before)[field.key as 'allowed'] ?? []).map(valueOf) },
    after: { kind: 'list' as const, items: (lists(after)[field.key as 'allowed'] ?? []).map(valueOf) },
  }));
  recordChange({
    guildId: guild.id,
    area: 'commands',
    action: 'changed',
    item: command ? (command.kind === 'slash' ? `/${command.name}` : command.name) : null,
    fields,
  });
  return null;
}
