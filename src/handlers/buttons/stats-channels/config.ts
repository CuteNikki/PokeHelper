import { Button } from 'classes/base/button';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { deleteStatsChannel, getStatsChannel, getStatsChannels } from 'database/statsChannels';

import { getStatsSettings, renderStatsList, STATS_CONFIG_ID, statsChannelName } from 'settings/statsChannels';

import { buildQuestion } from 'utility/confirm';
import { diffSettings, recordChange } from 'utility/history';
import { getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { createResponse, sendError, withNotice } from 'utility/response';
import { settingsContext } from 'utility/settings';
import { refreshStatsChannels } from 'utility/statsChannels';

/** The buttons that act on one stats channel, followed by its ID. */
const ACTIONS = [STATS_CONFIG_ID.delete, STATS_CONFIG_ID.confirmDelete, STATS_CONFIG_ID.back];

/** The buttons around the stats channel settings. Everything they need, also to confirm deleting, is in their custom ID, so they never stop working. */
export default new Button({
  customId: 'statscfg:',
  includesCustomId: true,
  permissions: ['ManageChannels'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const { customId, guild } = interaction;

    // Answered first, as Discord gives up after 3 seconds. None of them opens a popup
    await interaction.deferUpdate();
    if (customId === STATS_CONFIG_ID.list) return interaction.editReply(await renderStatsList(guild, t));
    if (customId === STATS_CONFIG_ID.toggle) {
      const { statsChannelsEnabled } = await getFeatureSwitches(guild.id);
      await setFeatureSwitch(guild.id, 'statsChannelsEnabled', !statsChannelsEnabled);
      recordChange({
        guildId: guild.id,
        area: 'stats-channels',
        action: 'changed',
        fields: diffSettings(guild, { enabled: statsChannelsEnabled }, { enabled: !statsChannelsEnabled }),
      });
      // Turned back on, the numbers are brought up to date right away
      if (!statsChannelsEnabled) await refreshStatsChannels(guild, await getStatsChannels(guild.id));
      return interaction.editReply(await renderStatsList(guild, t));
    }

    const action = ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (!action) return sendError(interaction, t('system.outdated'));
    const row = await getStatsChannel(customId.slice(action.length));
    if (row?.guildId !== guild.id) return interaction.editReply(createResponse(t('statsChannels.gone'), 'error'));
    const name = statsChannelName(row, guild, t);

    switch (action) {
      case STATS_CONFIG_ID.delete:
        return interaction.editReply(
          buildQuestion(
            {
              question: t('statsChannels.settings.deleteQuestion', { channel: name }),
              confirm: t('statsChannels.settings.deleteConfirm'),
              cancel: t('statsChannels.settings.keep'),
            },
            { confirm: `${STATS_CONFIG_ID.confirmDelete}${row.id}`, cancel: `${STATS_CONFIG_ID.back}${row.id}` },
          ),
        );
      case STATS_CONFIG_ID.confirmDelete:
        await deleteStatsChannel(row.id, name);
        // Forgotten first, so the channel being deleted doesn't look like someone deleting it by hand
        await guild.channels.cache
          .get(row.channelId)
          ?.delete('Stats channel deleted')
          .catch((error: unknown) => logger.warn(error, `Failed to delete stats channel ${row.channelId} in guild ${guild.id}`));
        return interaction.editReply(withNotice(t('statsChannels.settings.deleted', { channel: name }), 'success', await renderStatsList(guild, t)));
      case STATS_CONFIG_ID.back:
        return interaction.editReply(await getStatsSettings(row.id).render(settingsContext(interaction), t));
    }
  },
});
