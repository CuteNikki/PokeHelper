import { Button } from 'classes/base/button';

import { TICKET_OPEN_ID } from 'utility/tickets/panel';
import { startTicket } from 'utility/tickets/open';

/** A type's button on a ticket panel. */
export default new Button({
  customId: TICKET_OPEN_ID.button,
  includesCustomId: true,
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    return startTicket(interaction, interaction.customId.slice(TICKET_OPEN_ID.button.length));
  },
});
