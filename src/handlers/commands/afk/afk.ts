import { ApplicationIntegrationType, InteractionContextType, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { comeBack, goAfk, isAfk, MAX_AFK_REASON_LENGTH } from 'utility/afk';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendResponse } from 'utility/response';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
    .setName('afk')
    .setDescription('Say you are away in every server, until you write again. Again without a reason to be back')
    .addStringOption((option) =>
      option.setName('reason').setDescription('Why you are away, shown to whoever mentions you').setMaxLength(MAX_AFK_REASON_LENGTH),
    ),

  async execute(interaction) {
    const t = getTranslate(interaction.locale);
    const reason = interaction.options.getString('reason')?.trim() || null;
    // Without a reason while away, it's to come back, like writing a message
    if (!reason && isAfk(interaction.user.id)) {
      const welcome = await comeBack(interaction.user, t);
      if (welcome) return sendResponse(interaction, welcome, { ephemeral: true });
    }
    await goAfk(interaction.user.id, reason);
    const text = reason ? t('afk.set.doneWithReason', { reason }) : t('afk.set.done');
    return sendResponse(interaction, createResponse(text, 'success'), { ephemeral: true });
  },
});
