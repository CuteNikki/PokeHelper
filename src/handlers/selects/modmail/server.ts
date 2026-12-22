import { SelectMenu } from 'classes/base/select';

import { handleServerPick } from 'utility/modmail/interactions';
import { MODMAIL_ID } from 'utility/modmail/view';

/** Which server a DM is for. */
export default new SelectMenu({
  customId: MODMAIL_ID.pick,
  includesCustomId: true,
  async execute(interaction) {
    if (interaction.isStringSelectMenu()) await handleServerPick(interaction);
  },
});
