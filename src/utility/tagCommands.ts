import {
  type CommandInteraction,
  type Guild,
  type RESTPostAPIChatInputApplicationCommandsJSONBody,
  type RESTPutAPIApplicationGuildCommandsJSONBody,
  RESTJSONErrorCodes,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';

import type { ExtendedClient } from 'classes/base/client';

import { deleteTag, getTagByCommand, getTagByName, getTagsWithCommand, updateTag, type Tag } from 'database/tags';

import { type CommandTranslations, loadCommandTranslations, localizeCommand } from 'utility/commandLocalization';
import { isDiscordError } from 'utility/discord';
import { FALLBACK_LANGUAGE, getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import type { MessageContent } from 'utility/messages/content';

/** The command that posts every tag, which a tag's own command is a shorter way to. */
export const TAG_COMMAND = 'tag';

/** Why a tag can't be saved: another tag has its name, one of the bot's commands does, or Discord didn't take its command. */
export type TagProblem = 'nameTaken' | 'commandTaken' | 'commandFailed';

export class TagError extends Error {
  constructor(
    public problem: TagProblem,
    options?: ErrorOptions,
  ) {
    super(`A tag could not be saved: ${problem}`, options);
  }
}

/** A tag's own command as Discord gets it, like /rules, with the same option as /tag to post it for someone. */
export function tagCommandBody(name: string, translations = loadCommandTranslations()): RESTPostAPIChatInputApplicationCommandsJSONBody {
  const command = new SlashCommandBuilder()
    .setName(name)
    .setDescription(getTranslate(FALLBACK_LANGUAGE)('tags.command.description', { tag: name }))
    .addUserOption((option) => option.setName('for').setDescription(getTranslate(FALLBACK_LANGUAGE)('tags.command.for')))
    .toJSON();
  // Its name stays the tag's in every language, and the option is called what it is in /tag
  const own: CommandTranslations = Object.fromEntries(
    Object.entries(translations).map(([language, commands]) => [
      language,
      {
        [name]: { description: getTranslate(language)('tags.command.description', { tag: name }), options: { for: commands[TAG_COMMAND]?.options?.for ?? {} } },
      },
    ]),
  );
  return localizeCommand(command, own);
}

/** Whether one of the bot's own commands is called that, in any language, so members would see two with the same name. */
export function isBotCommand(names: Iterable<string>, name: string, translations = loadCommandTranslations()) {
  const taken = new Set([...names, ...Object.values(translations).flatMap((commands) => Object.values(commands).flatMap((command) => command.name ?? []))]);
  return [...taken].some((each) => each.toLowerCase() === name);
}

/**
 * The bot's command that was used. A server's own commands are its tags', which /tag posts, also when the bot got a command with the same
 * name since. Then the server's tags say which of the two it was.
 */
export async function usedCommand(
  commands: ExtendedClient['commands'],
  { commandName, commandGuildId, commandId }: Pick<CommandInteraction, 'commandName' | 'commandGuildId' | 'commandId'>,
  findTag: (guildId: string, commandId: string) => Promise<unknown> = getTagByCommand,
) {
  const command = commands.get(commandName);
  if (!commandGuildId || command?.options.devOnly) return command;
  if (!command) return commands.get(TAG_COMMAND);
  const tag = await findTag(commandGuildId, commandId).catch((error: unknown) => {
    logger.error(error, `Failed to look for the tag of the command ${commandName} in guild ${commandGuildId}`);
    return null;
  });
  return tag ? commands.get(TAG_COMMAND) : command;
}

const commandsRoute = (guild: Guild) => Routes.applicationGuildCommands(guild.client.application.id, guild.id);
const commandRoute = (guild: Guild, commandId: string) => Routes.applicationGuildCommand(guild.client.application.id, guild.id, commandId);

/** Make a tag's command, or rename the one it has, which keeps who may use it. Returns its ID. */
async function putCommand(guild: Guild, commandId: string | null, name: string) {
  const { rest } = guild.client;
  const body = tagCommandBody(name);
  if (commandId) {
    try {
      await rest.patch(commandRoute(guild, commandId), { body });
      return commandId;
    } catch (error) {
      // Gone, like after the bot was removed and added back, so it's made anew
      if (!isDiscordError(error, RESTJSONErrorCodes.UnknownApplicationCommand)) throw error;
    }
  }
  return ((await rest.post(commandsRoute(guild), { body })) as { id: string }).id;
}

async function removeCommand(guild: Guild, commandId: string) {
  await guild.client.rest.delete(commandRoute(guild, commandId)).catch((error: unknown) => {
    if (!isDiscordError(error, RESTJSONErrorCodes.UnknownApplicationCommand)) throw error;
  });
}

interface TagChanges {
  name?: string;
  content?: MessageContent;
  /** Whether it has a command of its own. */
  hasCommand?: boolean;
}

/** Change a tag and its own command with it. Discord comes first, so what's saved is what members see. Throws a {@link TagError}. */
export async function saveTag(guild: Guild, tag: Tag, { name = tag.name, content, hasCommand = tag.commandId !== null }: TagChanges): Promise<Tag> {
  const isRenamed = name !== tag.name;
  if (isRenamed && (await getTagByName(guild.id, name))) throw new TagError('nameTaken');

  let { commandId } = tag;
  if (hasCommand && (isRenamed || !commandId) && isBotCommand((guild.client as ExtendedClient).commands.keys(), name)) throw new TagError('commandTaken');
  try {
    if (hasCommand && (isRenamed || !commandId)) commandId = await putCommand(guild, commandId, name);
    else if (!hasCommand && commandId) {
      await removeCommand(guild, commandId);
      commandId = null;
    }
  } catch (error) {
    logger.warn(error, `Failed to change the command of the tag ${tag.name} in ${guild.name} (${guild.id})`);
    throw new TagError('commandFailed', { cause: error });
  }
  return updateTag(tag.id, { name, content, commandId });
}

/** Delete a tag and its own command. The tag goes even when Discord doesn't answer, after which the command only says that it's gone. */
export async function removeTagHere(guild: Guild, tag: Tag) {
  await deleteTag(tag.id);
  if (!tag.commandId) return;
  await removeCommand(guild, tag.commandId).catch((error: unknown) =>
    logger.warn(error, `Failed to delete the command of the tag ${tag.name} in ${guild.name} (${guild.id})`),
  );
}

/** Delete the commands of all of a server's tags, before the tags are, as nothing would know of them after. Failures are only logged. */
export async function removeTagCommands(guild: Guild) {
  for (const { name, commandId } of await getTagsWithCommand(guild.id)) {
    if (!commandId) continue;
    await removeCommand(guild, commandId).catch((error: unknown) =>
      logger.warn(error, `Failed to delete the command of the tag ${name} in ${guild.name} (${guild.id})`),
    );
  }
}

/** Make the commands of a server's tags again that Discord doesn't have anymore, like after the bot was removed and added back. */
export async function restoreTagCommands(guild: Guild) {
  const tags = await getTagsWithCommand(guild.id);
  if (tags.length === 0) return;
  const existing = new Set(((await guild.client.rest.get(commandsRoute(guild))) as { id: string }[]).map(({ id }) => id));
  for (const tag of tags) {
    if (tag.commandId && !existing.has(tag.commandId)) await updateTag(tag.id, { commandId: await putCommand(guild, null, tag.name) });
  }
}

/** The commands of a server's tags, for registering all of the developer server's commands at once, which would delete them otherwise. */
export async function tagCommandsOf(guildId: string): Promise<RESTPutAPIApplicationGuildCommandsJSONBody> {
  const translations = loadCommandTranslations();
  return (await getTagsWithCommand(guildId)).flatMap(({ name, commandId }) => (commandId ? [{ ...tagCommandBody(name, translations), id: commandId }] : []));
}
