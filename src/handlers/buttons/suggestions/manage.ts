import { Button } from 'classes/base/button';

import { handleSuggestionManageButton, SUGGESTION_MANAGE_PREFIX } from 'utility/suggestions/manage';

/** The buttons of the suggestion list and of a suggestion's panel. Only who opened them sees them, but they still need to manage the server. */
export default new Button({
  customId: SUGGESTION_MANAGE_PREFIX,
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    await handleSuggestionManageButton(interaction);
  },
});
