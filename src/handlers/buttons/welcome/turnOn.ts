import { Button } from 'classes/base/button';

import { setWelcomeEnabled } from 'database/welcome';

import { WELCOME_CUSTOM_ID, welcomeSettings } from 'settings/welcome';

import { getTranslate } from 'utility/i18next';
import { settingsContext } from 'utility/settings';

/** Turn On under the welcome settings, with the page it's on after it: turns everything on again that was turned off on the dashboard. */
export default new Button({
  customId: WELCOME_CUSTOM_ID.turnOn,
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferUpdate();
    await setWelcomeEnabled(interaction.guildId, true);
    const page = interaction.customId.slice(WELCOME_CUSTOM_ID.turnOn.length);
    return interaction.editReply(await welcomeSettings.render(settingsContext(interaction), getTranslate(interaction.locale), page));
  },
});
