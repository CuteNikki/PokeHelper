import { SelectMenu } from 'classes/base/select';

import { startTicket } from 'utility/tickets/open';
import { TICKET_OPEN_ID } from 'utility/tickets/panel';

/** A type picked from the list of a ticket panel. */
export default new SelectMenu({
  customId: TICKET_OPEN_ID.select,
  async execute(interaction) {
    if (!interaction.inCachedGuild() || !interaction.isStringSelectMenu()) return;
    return startTicket(interaction, interaction.values[0] ?? '');
  },
});
