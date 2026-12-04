import { Button } from 'classes/base/button';

import { handleSuggestionButton } from 'utility/suggestions/interactions';
import { SUGGESTION_BUTTON_PREFIX } from 'utility/suggestions/message';

/** The vote and Manage buttons on a suggestion, which anyone who sees it can press. Manage checks who's staff itself. */
export default new Button({
  customId: SUGGESTION_BUTTON_PREFIX,
  includesCustomId: true,
  execute: (interaction) => handleSuggestionButton(interaction),
});
