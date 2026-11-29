import { SelectMenu } from 'classes/base/select';

import { isInteraction } from 'utility/actions/actions';
import { ACTION_PICK_PREFIX, sendInteraction } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';
import { sendError } from 'utility/response';

/**
 * The action picked from the menu of someone's name. It's sent in the chat like /interact, and the select, which only whoever
 * opened it saw, goes away.
 */
export default new SelectMenu({
  customId: ACTION_PICK_PREFIX,
  includesCustomId: true,
  async execute(interaction) {
    const t = getTranslate(interaction.locale);
    const action = interaction.values[0];
    const target = await interaction.client.users.fetch(interaction.customId.slice(ACTION_PICK_PREFIX.length)).catch(() => null);
    if (!action || !isInteraction(action) || !target) return sendError(interaction, t('system.outdated'));

    // Deferred as an update, so the action is a message of its own in the chat, and the select it's picked in can be deleted
    await interaction.deferUpdate();
    // Kept when it couldn't be sent, which says so below it
    if (await sendInteraction(interaction, action, target, t)) await interaction.deleteReply().catch(() => null);
  },
});
