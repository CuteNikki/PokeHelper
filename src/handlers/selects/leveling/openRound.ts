import { SelectMenu } from 'classes/base/select';

import { getRound } from 'database/levelingRounds';

import { getRoundSettings, ROUND_CONFIG_ID } from 'settings/levelingRounds';

import { getTranslate } from 'utility/i18next';
import { createResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** Opens the settings of the round picked from the list. */
export default new SelectMenu({
  customId: ROUND_CONFIG_ID.open,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    const round = await getRound(interaction.values[0] ?? '');
    if (round?.guildId !== interaction.guildId) return interaction.editReply(createResponse(t('leveling.rounds.gone'), 'error'));
    return interaction.editReply(await getRoundSettings(round.id).render(settingsContext(interaction), t));
  },
});
