import type { ButtonInteraction, ModalSubmitInteraction } from 'discord.js';

import { countTicketTypes, createTicketType, getTicketPanel } from 'database/tickets';

import { getTicketTypeSettings, MAX_NAME_LENGTH, TICKET_CONFIG_ID } from 'settings/tickets';

import { formatNumber } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import { buildTextModal } from 'utility/modal';
import { createResponse, sendError } from 'utility/response';
import { settingsContext } from 'utility/settings';
import { MAX_PANEL_TYPES, syncTicketPanelMessage } from 'utility/tickets/panel';

const NAME_INPUT_ID = 'name';

/** Ask for the name of a new type of a panel. The rest is set in the type's settings, which open once it's made. */
export async function askForTicketTypeName(interaction: ButtonInteraction<'cached'>, panelId: string) {
  const t = getTranslate(interaction.locale);
  return interaction.showModal(
    buildTextModal({
      customId: `${TICKET_CONFIG_ID.newType}${panelId}`,
      title: t('tickets.config.types.addTitle'),
      label: t('tickets.config.type.name.label'),
      placeholder: t('tickets.config.types.addPlaceholder'),
      inputId: NAME_INPUT_ID,
      maxLength: MAX_NAME_LENGTH,
    }),
  );
}

/** Make the type named in the popup, and show its settings in place of the list of types. */
export async function handleNewTicketTypeModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild() || !interaction.isFromMessage()) return sendError(interaction, t('system.outdated'));
  if (!interaction.memberPermissions.has('ManageGuild')) {
    return sendError(interaction, t('system.modal.permissions', { permissions: t('permission.ManageGuild') }));
  }

  await interaction.deferUpdate();
  const panel = await getTicketPanel(interaction.customId.slice(TICKET_CONFIG_ID.newType.length));
  if (panel?.guildId !== interaction.guildId) return interaction.editReply(createResponse(t('tickets.config.notFound'), 'error'));
  // Checked again, as another admin may have added one while the popup was open
  if ((await countTicketTypes(panel.id)) >= MAX_PANEL_TYPES) {
    return sendError(interaction, t('tickets.config.types.full', { max: formatNumber(MAX_PANEL_TYPES, t) }));
  }

  const type = await createTicketType(panel, interaction.fields.getTextInputValue(NAME_INPUT_ID).trim());
  await syncTicketPanelMessage(interaction.guild, panel.id);
  return interaction.editReply(await getTicketTypeSettings(type.id).render(settingsContext(interaction), t));
}
