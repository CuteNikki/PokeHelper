import type { Client } from 'discord.js';

import { deleteReminder, getDueReminders, rescheduleReminder } from 'database/reminders';

import type { Reminder } from 'generated/prisma/client';
import { fetchMember } from 'utility/discord';
import { getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { nextOccurrence } from 'utility/reminders/time';
import { buildReminderMessage, postPermissions } from 'utility/reminders/view';
import { ownsGlobalWork, ownsGuild } from 'utility/shards';

/** Send a reminder by DM. Returns whether it arrived, which it doesn't when someone's DMs are closed. */
async function sendDm(client: Client, reminder: Reminder, next: Date | null, now: Date): Promise<boolean> {
  try {
    const user = await client.users.fetch(reminder.userId);
    await user.send(buildReminderMessage(reminder, false, next, now, getTranslate(reminder.locale)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Send a reminder in the channel it was set in. Returns whether it arrived, which it doesn't when the channel is gone or the bot can't
 * post there. On a server, only while who it's for is still on it and may still write there, so a reminder of someone who left, was
 * banned or lost access stops showing up there.
 */
async function sendInChannel(client: Client, reminder: Reminder, next: Date | null, now: Date): Promise<boolean> {
  if (!reminder.channelId) return false;
  try {
    const channel = await client.channels.fetch(reminder.channelId);
    if (!channel?.isSendable()) return false;
    if (!channel.isDMBased()) {
      const member = await fetchMember(channel.guild, reminder.userId);
      if (!member || !channel.permissionsFor(member).has(postPermissions(channel.isThread()))) return false;
    }
    await channel.send(buildReminderMessage(reminder, !channel.isDMBased(), next, now, getTranslate(reminder.locale)));
    return true;
  } catch {
    return false;
  }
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

      const ways = reminder.delivery === 'dm' ? [sendDm, sendInChannel] : [sendInChannel, sendDm];
      let delivered = false;
      for (const send of ways) if (!delivered) delivered = await send(client, reminder, next, now);
      if (!delivered) logger.warn(`Couldn't deliver reminder ${reminder.id} to ${reminder.userId}, neither by DM nor in channel ${reminder.channelId}`);
    } catch (error) {
      logger.error(error, `Failed to handle reminder ${reminder.id}`);
    }
  }
}
