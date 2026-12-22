'use server';

import type { CommandOverwrite, CommandsAnswer, CommandTargetType } from 'bot/api';
import { revalidatePath } from 'next/cache';

import { type ActionResult, askBot } from '@/lib/action';
import * as bot from '@/lib/bot';
import { fetchLocalCommands } from '@/lib/commands';
import { COMMAND_PERMISSIONS_SCOPE, DiscordError, putCommandPermissions } from '@/lib/discord';
import { getSession } from '@/lib/session';

const SNOWFLAKE = /^\d{16,20}$/;
const TARGET_TYPES = new Set<unknown>(['role', 'user', 'channel'] satisfies CommandTargetType[]);

/** Whether what the page sent is a permission, as anyone can send anything to an action. */
const isOverwrite = (value: unknown): value is CommandOverwrite => {
  const entry = value as Partial<Record<keyof CommandOverwrite, unknown>> | null;
  return (
    typeof entry === 'object' &&
    entry !== null &&
    typeof entry.id === 'string' &&
    SNOWFLAKE.test(entry.id) &&
    TARGET_TYPES.has(entry.type) &&
    typeof entry.allow === 'boolean'
  );
};

export const findMembers = async (serverId: string, search: string) => askBot((userId) => bot.searchMembers(userId, serverId, search));

/**
 * Replace who may use a command, or all of them by the application's ID, which Discord only lets someone do with their own token. The bot
 * is asked first, for whether they may manage the server and which commands there are, and after, for how it is now.
 */
export async function saveCommandPermissions(serverId: string, commandId: string, overwrites: unknown[]): Promise<ActionResult<CommandsAnswer>> {
  const session = await getSession();
  if (!session) return { error: 'unauthorized' };
  if (!session.scopes?.includes(COMMAND_PERMISSIONS_SCOPE)) return { error: 'loginAgain' };
  const current = await askBot((userId) => bot.fetchCommands(userId, serverId));
  if ('error' in current) return current;
  const { applicationId, commands, limit } = current.answer;
  const isCommand = commandId === applicationId || commands.some((command) => command.id === commandId);
  if (!isCommand || !Array.isArray(overwrites) || overwrites.length > limit || !overwrites.every(isOverwrite)) return { error: 'invalid' };
  if (new Set(overwrites.map((entry) => entry.id)).size !== overwrites.length) return { error: 'invalid' };

  const sent = overwrites.map(({ id, type, allow }) => ({ id, type, allow }));
  try {
    await putCommandPermissions(session.token, serverId, commandId, sent);
  } catch (error) {
    if (error instanceof DiscordError && error.status === 401) return { error: 'loginAgain' };
    if (error instanceof DiscordError && error.status === 403) return { error: 'discordRefused' };
    if (error instanceof DiscordError && error.status === 429) return { error: 'tooFast' };
    console.error('Failed to change command permissions', error);
    return { error: 'unavailable' };
  }
  // Discord changed it for them, so the bot didn't see it: it's told, for the server's history. Saved already, so failing to tell it isn't an error
  await bot
    .postCommandHistory(session.user.id, serverId, commandId, current.answer.overwrites[commandId] ?? [], sent)
    .catch((error: unknown) => console.error('Failed to note changed command permissions', error));
  revalidatePath('/dashboard/[serverId]', 'layout');
  return askBot((userId) => fetchLocalCommands(userId, serverId));
}
