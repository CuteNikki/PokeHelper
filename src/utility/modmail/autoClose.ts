import { type Client, time, TimestampStyles } from 'discord.js';

import { getInactiveTalks, updateTalk } from 'database/modmail';

import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { findThread } from 'utility/modmail/relay';
import { closeTalk } from 'utility/modmail/talks';
import { modmailNotice } from 'utility/modmail/view';
import { autoCloseStep, SHORTEST_WARNING } from 'utility/tickets/autoClose';

/** Warn both sides of conversations nobody wrote in for most of the server's time, and close those still quiet once it's up, like tickets. */
export async function runModmailAutoCloseJob(client: Client<true>) {
  const now = Date.now();
  for (const { talk, hours } of await getInactiveTalks(new Date(now - SHORTEST_WARNING))) {
    const guild = client.guilds.cache.get(talk.guildId);
    const due = guild && autoCloseStep(talk, hours, now);
    if (!due) continue;
    try {
      if (due.step === 'close') {
        await closeTalk(client, talk.id, null, null);
        continue;
      }
      // Saved first, so a member who can't get DMs anymore isn't tried again every few minutes
      await updateTalk(talk.id, { warnedAt: new Date(now) });
      const warning = modmailNotice(guildTranslate(guild)('modmail.autoClose.warning', { time: time(due.closesAt, TimestampStyles.RelativeTime) }), 'warning');
      const thread = await findThread(client, talk);
      // The member is warned also when the staff can't be, like in a thread they locked
      await thread?.send(warning).catch((error: unknown) => logger.warn(error, `Couldn't warn the staff about modmail #${talk.number}`));
      const user = await client.users.fetch(talk.userId);
      await user.send(warning).catch((error: unknown) => logger.debug(error, `Couldn't warn ${talk.userId} about modmail #${talk.number}`));
    } catch (error) {
      logger.error(error, `Failed to close the inactive modmail #${talk.number} in guild ${guild.id}`);
    }
  }
}
