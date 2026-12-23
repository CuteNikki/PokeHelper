import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { getGuildModmail } from 'database/modmail';

import { isBlacklistedUser } from 'utility/blacklist';
import { logger } from 'utility/logger';
import { isOpenTalkThread } from 'utility/modmail/cache';
import { carryMemberEdit, carryStaffEdit, inOrder } from 'utility/modmail/relay';

/** Edits carry over to the other side. */
export default new Event({
  name: Events.MessageUpdate,
  once: false,
  async execute(client, _before, updated) {
    if (updated.guildId && !isOpenTalkThread(updated.channelId)) return;
    try {
      const message = updated.partial ? await updated.fetch() : updated;
      // Discord also reports links getting their preview, which isn't an edit
      if (message.author.bot || message.editedTimestamp === null) return;
      if (isBlacklistedUser(message.author.id)) return;
      await inOrder(message.channelId, async () =>
        message.inGuild() ? carryStaffEdit(message.guild, await getGuildModmail(message.guildId), message) : carryMemberEdit(client, message),
      );
    } catch (error) {
      logger.error(error, `Failed to carry over the edit of the modmail message ${updated.id}`);
    }
  },
});
