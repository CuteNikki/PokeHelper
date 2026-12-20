import { Button } from 'classes/base/button';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { deleteSocialAlert, getSocialAlert } from 'database/socialAlerts';

import { ALERT_CONFIG_ID, alertName, getAlertSettings, renderAlertList } from 'settings/socialAlerts';

import { buildQuestion } from 'utility/confirm';
import { diffSettings, recordChange } from 'utility/history';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendError, withNotice } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** The buttons that act on one alert, followed by its ID. */
const ACTIONS = [ALERT_CONFIG_ID.delete, ALERT_CONFIG_ID.confirmDelete, ALERT_CONFIG_ID.back];

/** The buttons around the alert settings. Everything they need, also to confirm deleting, is in their custom ID, so they never stop working. */
export default new Button({
  customId: 'alertcfg:',
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const { customId, guild } = interaction;

    // Answered first, as Discord gives up after 3 seconds. None of them opens a popup
    await interaction.deferUpdate();
    if (customId === ALERT_CONFIG_ID.list) return interaction.editReply(await renderAlertList(guild, t));
    if (customId === ALERT_CONFIG_ID.toggle) {
      const { socialAlertsEnabled } = await getFeatureSwitches(guild.id);
      await setFeatureSwitch(guild.id, 'socialAlertsEnabled', !socialAlertsEnabled);
      recordChange({
        guildId: guild.id,
        area: 'social-alerts',
        action: 'changed',
        fields: diffSettings(guild, { enabled: socialAlertsEnabled }, { enabled: !socialAlertsEnabled }),
      });
      return interaction.editReply(await renderAlertList(guild, t));
    }

    const action = ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (!action) return sendError(interaction, t('system.outdated'));
    const alert = await getSocialAlert(customId.slice(action.length));
    if (alert?.guildId !== guild.id) return interaction.editReply(createResponse(t('socialAlerts.gone'), 'error'));
    const name = alertName(alert, t);

    switch (action) {
      case ALERT_CONFIG_ID.delete:
        return interaction.editReply(
          buildQuestion(
            {
              question: t('socialAlerts.settings.deleteQuestion', { source: name }),
              confirm: t('socialAlerts.settings.deleteConfirm'),
              cancel: t('socialAlerts.settings.keep'),
            },
            { confirm: `${ALERT_CONFIG_ID.confirmDelete}${alert.id}`, cancel: `${ALERT_CONFIG_ID.back}${alert.id}` },
          ),
        );
      case ALERT_CONFIG_ID.confirmDelete:
        await deleteSocialAlert(alert.id);
        return interaction.editReply(withNotice(t('socialAlerts.settings.deleted', { source: name }), 'success', await renderAlertList(guild, t)));
      case ALERT_CONFIG_ID.back:
        return interaction.editReply(await getAlertSettings(alert.id).render(settingsContext(interaction), t));
    }
  },
});
