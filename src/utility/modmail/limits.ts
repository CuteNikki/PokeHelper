import { RESTJSONErrorCodes, type TextChannel } from 'discord.js';

import { isDiscordError } from 'utility/discord';
import { HOUR, SECOND } from 'utility/duration';
import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { modmailNotice } from 'utility/modmail/view';
import { takeCooldown } from 'utility/rateLimit';

/** What a server can run out of, so what members write can't be passed on: active threads, or webhooks, which their messages are posted with. */
export type ModmailLimit = 'threads' | 'webhooks';

/** How many seconds the staff aren't told the same again. */
const NOTICE_COOLDOWN = HOUR / SECOND;

/** Which limit of Discord an error is about, or null if it's something else. */
export function limitOf(error: unknown): ModmailLimit | null {
  if (isDiscordError(error, RESTJSONErrorCodes.MaximumActiveThreads)) return 'threads';
  const isWebhooks = isDiscordError(error, RESTJSONErrorCodes.MaximumNumberOfWebhooksReached, RESTJSONErrorCodes.MaximumNumberOfWebhooksPerGuildReached);
  return isWebhooks ? 'webhooks' : null;
}

/** Tell the staff in their channel that someone couldn't write to them because of a limit, as only they can do something about it. */
export async function tellStaff(channel: TextChannel, limit: ModmailLimit) {
  if (takeCooldown(`modmail-${limit}`, channel.guild.id, NOTICE_COOLDOWN) !== null) return;
  await channel
    .send(modmailNotice(guildTranslate(channel.guild)(`modmail.limits.${limit}`), 'warning'))
    .catch((error: unknown) => logger.warn(error, `Failed to say that guild ${channel.guild.id} has no more ${limit} for modmail`));
}
