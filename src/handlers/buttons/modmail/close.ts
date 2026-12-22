import { Button } from 'classes/base/button';

import { handleStaffButton } from 'utility/modmail/interactions';
import { MODMAIL_ID } from 'utility/modmail/view';

export default new Button({
  customId: MODMAIL_ID.close,
  async execute(interaction) {
    if (interaction.inCachedGuild()) await handleStaffButton(interaction);
  },
});
