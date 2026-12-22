import { Events, userMention } from 'discord.js';

import { Event } from 'classes/base/event';

import { getOpenTalk } from 'database/modmail';

import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { findThread } from 'utility/modmail/relay';
import { modmailNotice } from 'utility/modmail/view';

/** The staff are told when the member they're writing with leaves, as answers may not reach them anymore. */
export default new Event({
  name: Events.GuildMemberRemove,
  once: false,
  async execute(client, member) {
    try {
      const talk = await getOpenTalk(member.guild.id, member.id);
      const thread = talk && (await findThread(client, talk));
      await thread?.send(modmailNotice(guildTranslate(member.guild)('modmail.actions.left', { user: userMention(member.id) }), 'warning'));
    } catch (error) {
      logger.error(error, `Failed to note in modmail that ${member.id} left guild ${member.guild.id}`);
    }
  },
});
