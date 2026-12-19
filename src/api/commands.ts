import { ApplicationCommandPermissionType, ApplicationCommandType } from 'discord.js';

import type { Access } from 'api/access';
import { ApiError } from 'api/error';
import { peopleOf } from 'api/people';
import type { CommandInfo, CommandOverwrite, CommandsAnswer, CommandTargetType } from 'api/types';

import { RecentCache } from 'utility/cache';

/** How long the bot's commands are kept, as they only change when they're registered again. */
const COMMANDS_LIFETIME = 10 * 60 * 1000;
/** The most permissions Discord takes for a command. */
const MAX_OVERWRITES = 100;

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

/** The bot's commands and who may use them on the server, read fresh from Discord, as anyone can change them there too. */
export async function getCommandPermissions(access: Access): Promise<CommandsAnswer> {
  const { guild, member } = access;
  const [list, fetched] = await Promise.all([
    loadCommands(access).catch(() => {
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
    people: await peopleOf(guild, userIds),
    canManageRoles: member.permissions.has('ManageRoles'),
    limit: MAX_OVERWRITES,
  };
}
