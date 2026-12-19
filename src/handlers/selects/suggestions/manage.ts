import { SelectMenu } from 'classes/base/select';

import { handleSuggestionManageSelect, SUGGESTION_MANAGE_PREFIX } from 'utility/suggestions/manage';

/** The status select of the suggestion list. */
export default new SelectMenu({
  customId: SUGGESTION_MANAGE_PREFIX,
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    await handleSuggestionManageSelect(interaction);
  },
});
