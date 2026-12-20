import {
  ApplicationCommandType,
  ApplicationIntegrationType,
  ContextMenuCommandBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { getGiveawayByMessage } from 'database/giveaways';

import { getGiveawaySettings } from 'settings/giveaway';

import { renderGiveawayPanel } from 'utility/giveaways/manage';
import { buildReactionGiveawayModal } from 'utility/giveaways/startOnMessage';
import { getTranslate } from 'utility/i18next';
import { sendResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';

/**
 * A giveaway from the Apps menu of a message. On a giveaway's post or message, it opens that giveaway's panel, without looking for it in
 * the list. On any other message, like an announcement, it starts one there, entered by reacting to it, as a message can only have one.
 * One menu entry for both, as Discord only allows an app five on messages.
 */
export default new Command<ApplicationCommandType.Message>({
  data: new ContextMenuCommandBuilder()
    .setType(ApplicationCommandType.Message)
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('Giveaway'),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    // One quick lookup before the popup, which has to be the first answer within 3 seconds
    const giveaway = await getGiveawayByMessage(interaction.targetId);
    if (giveaway?.guildId === interaction.guildId) {
      await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
      const payload =
        giveaway.status === 'draft'
          ? await getGiveawaySettings(giveaway.id).render(settingsContext(interaction), t)
          : await renderGiveawayPanel(interaction.guild, giveaway, t);
      return sendResponse(interaction, payload, { ephemeral: true });
    }
    return interaction.showModal(buildReactionGiveawayModal(interaction.targetMessage, t));
  },
});
