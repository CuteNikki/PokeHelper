import type { Client } from 'discord.js';

import { getDeveloperIds } from 'utility/developers';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import type { ResponsePayload } from 'utility/response';

/** DMs don't say someone's language, so it's guessed from a server they're on. */
export const dmTranslate = (client: Client, userId: string) => guildTranslate(client.guilds.cache.find(({ members }) => members.cache.has(userId)));

/** Send someone a DM. Returns whether it arrived, which it doesn't when they don't take any. Never throws. */
export async function sendDm(client: Client, userId: string, message: ResponsePayload): Promise<boolean> {
  try {
    await client.users.send(userId, message);
    return true;
  } catch (error) {
    logger.debug(error, `Couldn't send a DM to ${userId}`);
    return false;
  }
}

/** Send the bot's developers a DM, each in their language. */
export async function tellDevelopers(client: Client<true>, build: (t: Translate) => ResponsePayload) {
  const developers = await getDeveloperIds(client).catch(() => new Set<string>());
  await Promise.all([...developers].map((developerId) => sendDm(client, developerId, build(dmTranslate(client, developerId)))));
}
