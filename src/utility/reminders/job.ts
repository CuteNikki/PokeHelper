import type { Client } from 'discord.js';

import { deleteReminder, getDueReminders, rescheduleReminder, retryReminder, setReminderFailing } from 'database/reminders';

import type { Reminder } from 'generated/prisma/client';
import { isBlacklistedUser } from 'utility/blacklist';
import { fetchMember } from 'utility/discord';
import { getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { afterFailure, type Failure, failureOf } from 'utility/reminders/failure';
import { nextOccurrence } from 'utility/reminders/time';
import { buildReminderMessage, postPermissions } from 'utility/reminders/view';
import { ownsGlobalWork, ownsGuild } from 'utility/shards';

/** Send a reminder by DM. Returns why it didn't arrive, like when someone's DMs are closed, or null if it did. */
async function sendDm(client: Client, reminder: Reminder, next: Date | null, now: Date): Promise<Failure | null> {
  try {
    const user = await client.users.fetch(reminder.userId);
    await user.send(buildReminderMessage(reminder, false, next, now, getTranslate(reminder.locale)));
    return null;
  } catch (error) {
    return failureOf(error);
  }
}

/**
 * Send a reminder in the channel it was set in. Returns why it didn't arrive, like when the channel is gone or the bot can't post there,
 * or null if it did. On a server, only while who it's for is still on it and may still write there, so a reminder of someone who left,
 * was banned or lost access stops showing up there.
 */
async function sendInChannel(client: Client, reminder: Reminder, next: Date | null, now: Date): Promise<Failure | null> {
  if (!reminder.channelId) return { reason: 'it was set without a channel', temporary: false };
  try {
    const channel = await client.channels.fetch(reminder.channelId);
    if (!channel?.isSendable()) return { reason: "the channel can't be written in", temporary: false };
    if (!channel.isDMBased()) {
      const member = await fetchMember(channel.guild, reminder.userId);
      if (member === undefined) return { reason: "Discord didn't say whether they're on the server", temporary: true };
      if (!member) return { reason: "they're not on the server anymore", temporary: false };
      if (!channel.permissionsFor(member).has(postPermissions(channel.isThread()))) return { reason: "they can't write there anymore", temporary: false };
    }
    await channel.send(buildReminderMessage(reminder, !channel.isDMBased(), next, now, getTranslate(reminder.locale)));
    return null;
  } catch (error) {
    return failureOf(error);
  }
}

/** Try a reminder that didn't arrive again later, or give up on it. Why is only logged when it's news, not every day for a repeating one. */
async function handleFailure(reminder: Reminder, failures: Record<'dm' | 'channel', Failure>, next: Date | null, now: Date) {
  const what = `reminder ${reminder.id} to ${reminder.userId}`;
  const why = `by DM: ${failures.dm.reason}, in channel ${reminder.channelId}: ${failures.channel.reason}`;
  const result = afterFailure(reminder, [failures.dm, failures.channel], now);

  if (result.action === 'retry') {
    await retryReminder(reminder, next, result.at);
    logger.warn(`Couldn't deliver ${what}, trying again at ${result.at.toISOString()} (${why})`);
  } else if (result.action === 'delete') {
    await deleteReminder(reminder.id);
    logger.info(`Deleted ${what}, which couldn't be delivered since ${reminder.failingSince?.toISOString()} (${why})`);
  } else if (result.startsFailing) {
    await setReminderFailing(reminder.id, now);
    logger.warn(`Couldn't deliver ${what}, which is deleted if none arrives for 30 days (${why})`);
  } else if (!reminder.failingSince) logger.warn(`Couldn't deliver ${what} (${why})`);
}

/**
 * Send the reminders that are due, by DM or in their channel, falling back to the other way. Repeating ones move on, the others are deleted.
 * Ones missed while offline go off once it's back, repeating ones once and not for every time they missed.
 */
export async function runReminderJob(client: Client) {
  const now = new Date();
  for (const reminder of await getDueReminders(now)) {
    // Set in a server, only the process with that server can post it there. One set in DMs belongs to no server
    if (!(reminder.guildId ? ownsGuild(client, reminder.guildId) : ownsGlobalWork(client))) continue;
    try {
      const next = reminder.repeat ? nextOccurrence(reminder.startAt, reminder.repeat, reminder.timezone, now) : null;
      // Saved before sending, so a crash in between doesn't send it again and again. One deleted meanwhile isn't sent
      const stillThere = next ? await rescheduleReminder(reminder.id, reminder.dueAt, next) : await deleteReminder(reminder.id);
      if (!stillThere) continue;
      // Repeating ones go on once they're off the blacklist, the others are over
      if (isBlacklistedUser(reminder.userId)) continue;

      const send = { dm: sendDm, channel: sendInChannel };
      const [first, second] = reminder.delivery === 'dm' ? (['dm', 'channel'] as const) : (['channel', 'dm'] as const);
      const firstFailure = await send[first](client, reminder, next, now);
      const secondFailure = firstFailure && (await send[second](client, reminder, next, now));
      if (firstFailure && secondFailure) {
        const failures = first === 'dm' ? { dm: firstFailure, channel: secondFailure } : { dm: secondFailure, channel: firstFailure };
        await handleFailure(reminder, failures, next, now);
      } else if (next && reminder.failingSince) await setReminderFailing(reminder.id, null);
    } catch (error) {
      logger.error(error, `Failed to handle reminder ${reminder.id}`);
    }
  }
}
