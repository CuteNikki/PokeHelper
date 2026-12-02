import { SelectMenu } from 'classes/base/select';

import { getTicketPanel } from 'database/tickets';

import { getTicketPanelSettings, TICKET_CONFIG_ID } from 'settings/tickets';

import { getTranslate } from 'utility/i18next';
import { createResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** Opens the settings of the panel picked from the list of ticket panels. */
export default new SelectMenu({
  customId: TICKET_CONFIG_ID.open,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    const panel = await getTicketPanel(interaction.values[0] ?? '');
    if (panel?.guildId !== interaction.guildId) return interaction.editReply(createResponse(t('tickets.config.notFound'), 'error'));
    return interaction.editReply(await getTicketPanelSettings(panel.id).render(settingsContext(interaction), t));
  },
});
