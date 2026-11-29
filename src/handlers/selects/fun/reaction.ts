import { messageLink } from 'discord.js';

import { SelectMenu } from 'classes/base/select';

import { isReaction } from 'utility/actions/actions';
import { buildReaction, parseReactionPickId, REACTION_PICK_PREFIX, sendWithGif } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';
import { sendError } from 'utility/response';

/**
 * The reaction picked from the menu of a message. It's sent in the chat, linking to the message, and the select, which only whoever
 * opened it saw, goes away.
 */
export default new SelectMenu({
  customId: REACTION_PICK_PREFIX,
  includesCustomId: true,
  async execute(interaction) {
    const t = getTranslate(interaction.locale);
    const action = interaction.values[0];
    const subject = parseReactionPickId(interaction.customId);
    if (!action || !isReaction(action) || !subject || !interaction.channelId) return sendError(interaction, t('system.outdated'));

    // The select is in the same channel as the message, so that's where the message is
    const url = interaction.guildId
      ? messageLink(interaction.channelId, subject.messageId, interaction.guildId)
      : messageLink(interaction.channelId, subject.messageId);
    // Deferred as an update, so the reaction is a message of its own in the chat, and the select it's picked in can be deleted
    await interaction.deferUpdate();
    const sent = await sendWithGif(interaction, action, (gif) => buildReaction(interaction.user, action, gif, t, { url, authorId: subject.authorId }));
    // Kept when it couldn't be sent, which says so below it
    if (sent) await interaction.deleteReply().catch(() => null);
  },
});
