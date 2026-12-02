import { Button } from 'classes/base/button';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { deleteTicketType, getTicketPanel, getTicketPanels, getTicketType } from 'database/tickets';

import { getTicketPanelSettings, getTicketTypeSettings, renderTicketPanelList, renderTicketTypeList, TICKET_CONFIG_ID } from 'settings/tickets';

import { buildQuestion } from 'utility/confirm';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendError, withNotice } from 'utility/response';
import { settingsContext } from 'utility/settings';
import { deleteTicketPanel, syncTicketPanelMessage } from 'utility/tickets/panel';
import { askForTicketTypeName } from 'utility/tickets/setup';

/** The buttons that act on one panel, followed by its ID. */
const PANEL_ACTIONS = [
  TICKET_CONFIG_ID.types,
  TICKET_CONFIG_ID.addType,
  TICKET_CONFIG_ID.repost,
  TICKET_CONFIG_ID.delete,
  TICKET_CONFIG_ID.confirmDelete,
  TICKET_CONFIG_ID.back,
];
/** The buttons that act on one type, followed by its ID. */
const TYPE_ACTIONS = [TICKET_CONFIG_ID.deleteType, TICKET_CONFIG_ID.confirmDeleteType, TICKET_CONFIG_ID.backType];

/** The buttons around the ticket settings. Everything they need, also to confirm deleting, is in their custom ID, so they never stop working. */
export default new Button({
  customId: 'ticketcfg:',
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const { customId, guild } = interaction;

    // A popup has to be the first answer, so it's checked before anything is loaded
    if (customId.startsWith(TICKET_CONFIG_ID.addType)) return askForTicketTypeName(interaction, customId.slice(TICKET_CONFIG_ID.addType.length));

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();

    if (customId === TICKET_CONFIG_ID.list) return interaction.editReply(await renderTicketPanelList(guild, t));

    if (customId === TICKET_CONFIG_ID.toggle) {
      const { ticketsEnabled } = await getFeatureSwitches(guild.id);
      await setFeatureSwitch(guild.id, 'ticketsEnabled', !ticketsEnabled);
      // The posted panels show their buttons turned off, or on again
      for (const panel of await getTicketPanels(guild.id)) await syncTicketPanelMessage(guild, panel.id);
      return interaction.editReply(await renderTicketPanelList(guild, t));
    }

    const typeAction = TYPE_ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (typeAction) {
      const type = await getTicketType(customId.slice(typeAction.length));
      if (type?.guildId !== guild.id) return interaction.editReply(createResponse(t('tickets.config.type.notFound'), 'error'));
      switch (typeAction) {
        case TICKET_CONFIG_ID.deleteType:
          return interaction.editReply(
            buildQuestion(
              {
                question: t('tickets.config.type.deleteQuestion', { name: type.name }),
                confirm: t('tickets.config.type.deleteConfirm'),
                cancel: t('tickets.config.keep'),
              },
              { confirm: `${TICKET_CONFIG_ID.confirmDeleteType}${type.id}`, cancel: `${TICKET_CONFIG_ID.backType}${type.id}` },
            ),
          );
        case TICKET_CONFIG_ID.confirmDeleteType: {
          await deleteTicketType(type.id);
          await syncTicketPanelMessage(guild, type.panelId);
          const panel = await getTicketPanel(type.panelId);
          if (!panel) return interaction.editReply(createResponse(t('tickets.config.notFound'), 'error'));
          return interaction.editReply(withNotice(t('tickets.config.type.deleted'), 'success', renderTicketTypeList(panel, guild, t)));
        }
        case TICKET_CONFIG_ID.backType:
          return interaction.editReply(await getTicketTypeSettings(type.id).render(settingsContext(interaction), t));
      }
    }

    const action = PANEL_ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (!action) return sendError(interaction, t('system.outdated'));
    const panel = await getTicketPanel(customId.slice(action.length));
    if (panel?.guildId !== guild.id) return interaction.editReply(createResponse(t('tickets.config.notFound'), 'error'));

    switch (action) {
      case TICKET_CONFIG_ID.types:
        return interaction.editReply(renderTicketTypeList(panel, guild, t));

      case TICKET_CONFIG_ID.repost:
        await syncTicketPanelMessage(guild, panel.id, true);
        return interaction.editReply(await getTicketPanelSettings(panel.id).render(settingsContext(interaction), t));

      case TICKET_CONFIG_ID.delete:
        return interaction.editReply(
          buildQuestion(
            {
              question: t('tickets.config.deleteQuestion', { name: panel.name }),
              confirm: t('tickets.config.deleteConfirm'),
              cancel: t('tickets.config.keep'),
            },
            { confirm: `${TICKET_CONFIG_ID.confirmDelete}${panel.id}`, cancel: `${TICKET_CONFIG_ID.back}${panel.id}` },
          ),
        );

      case TICKET_CONFIG_ID.confirmDelete:
        await deleteTicketPanel(guild, panel);
        return interaction.editReply(withNotice(t('tickets.config.deleted'), 'success', await renderTicketPanelList(guild, t)));

      case TICKET_CONFIG_ID.back:
        return interaction.editReply(await getTicketPanelSettings(panel.id).render(settingsContext(interaction), t));
    }
  },
});
