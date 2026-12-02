import { Button } from 'classes/base/button';

import { handleTicketRating, TICKET_RATE_PREFIX } from 'utility/tickets/rating';

/** A star button under the rating question, sent in DMs once a ticket closes. */
export default new Button({
  customId: TICKET_RATE_PREFIX,
  includesCustomId: true,
  execute: handleTicketRating,
});
