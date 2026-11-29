import { userMention } from 'discord.js';

import { Button } from 'classes/base/button';

import { ACTION_BACK_PREFIX, parseActionBackId, sendInteraction, withComponentDisabled } from 'utility/actions/message';
import { getTranslate } from 'utility/i18next';
import { sendError } from 'utility/response';

/**
 * The button to do an action back, like hugging back, which only the one it was done to can use. Its button is turned off, so it's
 * answered once, and the answer has a button of its own, to go back and forth.
 */
export default new Button({
  customId: ACTION_BACK_PREFIX,
  includesCustomId: true,
  async execute(interaction) {
    const t = getTranslate(interaction.locale);
    const parsed = parseActionBackId(interaction.customId);
    if (!parsed) return sendError(interaction, t('system.outdated'));
    if (interaction.user.id !== parsed.targetId) return sendError(interaction, t('actions.onlyTarget', { target: userMention(parsed.targetId) }));

    const user = await interaction.client.users.fetch(parsed.userId).catch(() => null);
    if (!user) return sendError(interaction, t('system.outdated'));

    await interaction.update({
      components: withComponentDisabled(
        interaction.message.components.map((component) => component.toJSON()),
        interaction.customId,
      ),
    });
    return sendInteraction(interaction, parsed.action, user, t);
  },
});
