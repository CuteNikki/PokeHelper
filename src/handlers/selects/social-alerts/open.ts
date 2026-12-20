import { SelectMenu } from 'classes/base/select';

import { getSocialAlert } from 'database/socialAlerts';

import { ALERT_CONFIG_ID, getAlertSettings } from 'settings/socialAlerts';

import { getTranslate } from 'utility/i18next';
import { createResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** Opens the settings of the alert picked from the list. */
export default new SelectMenu({
  customId: ALERT_CONFIG_ID.open,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    const alert = await getSocialAlert(interaction.values[0] ?? '');
    if (alert?.guildId !== interaction.guildId) return interaction.editReply(createResponse(t('socialAlerts.gone'), 'error'));
    return interaction.editReply(await getAlertSettings(alert.id).render(settingsContext(interaction), t));
  },
});
