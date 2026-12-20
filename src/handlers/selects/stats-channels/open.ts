import { SelectMenu } from 'classes/base/select';

import { getStatsChannel } from 'database/statsChannels';

import { getStatsSettings, STATS_CONFIG_ID } from 'settings/statsChannels';

import { getTranslate } from 'utility/i18next';
import { createResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** Opens the settings of the stats channel picked from the list. */
export default new SelectMenu({
  customId: STATS_CONFIG_ID.open,
  permissions: ['ManageChannels'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    const row = await getStatsChannel(interaction.values[0] ?? '');
    if (row?.guildId !== interaction.guildId) return interaction.editReply(createResponse(t('statsChannels.gone'), 'error'));
    return interaction.editReply(await getStatsSettings(row.id).render(settingsContext(interaction), t));
  },
});
