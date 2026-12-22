import 'server-only';

import type { CommandInfo, CommandsAnswer } from 'bot/api';
import { getLocale, getTranslations } from 'next-intl/server';

import { fetchCommands } from '@/lib/bot';
import { type MenuCommand, referenceIn } from '@/lib/reference';

/** The bot's commands on a server and who may use them, called and described like Discord does in the page's language. */
export async function fetchLocalCommands(userId: string, serverId: string): Promise<CommandsAnswer> {
  const [answer, locale, t] = await Promise.all([fetchCommands(userId, serverId), getLocale(), getTranslations('docs.menus')]);
  const reference = referenceIn(locale).commands;
  const localize = (command: CommandInfo): CommandInfo => {
    const known = reference.find(({ id, kind }) => id === command.name && kind === command.kind);
    // One that's newer than the reference stays as the bot calls it
    if (!known) return command;
    return { ...command, name: known.name, description: known.description ?? t(known.id as MenuCommand) };
  };
  return { ...answer, commands: answer.commands.map(localize).sort((a, b) => a.name.localeCompare(b.name, locale)) };
}
