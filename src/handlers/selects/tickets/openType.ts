import { SelectMenu } from 'classes/base/select';

import { getTicketType } from 'database/tickets';

import { getTicketTypeSettings, TICKET_CONFIG_ID } from 'settings/tickets';

import { getTranslate } from 'utility/i18next';
import { createResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** Opens the settings of the type picked from a panel's list of types. */
export default new SelectMenu({
  customId: TICKET_CONFIG_ID.openType,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    const type = await getTicketType(interaction.values[0] ?? '');
    if (type?.guildId !== interaction.guildId) return interaction.editReply(createResponse(t('tickets.config.type.notFound'), 'error'));
    return interaction.editReply(await getTicketTypeSettings(type.id).render(settingsContext(interaction), t));
  },
});
