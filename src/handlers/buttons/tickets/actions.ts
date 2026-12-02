import { Button } from 'classes/base/button';

import { getTranslate } from 'utility/i18next';
import { createResponse, sendError } from 'utility/response';
import { canHandle, reopenTicket, toggleClaim } from 'utility/tickets/actions';
import { answerWithAction, askToClose, askToDelete, confirmDelete, TICKET_KEEP_ID, ticketHere } from 'utility/tickets/interactions';
import { TICKET_BUTTON_ID } from 'utility/tickets/message';

/** The buttons in tickets. They find their ticket by the channel they're in, and check who may use them, as everyone in it sees them. */
export default new Button({
  customId: 'ticket:',
  includesCustomId: true,
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const { customId } = interaction;

    // A popup has to be the first answer
    if (customId === TICKET_BUTTON_ID.close) return askToClose(interaction);
    if (customId === TICKET_KEEP_ID) return interaction.update(createResponse(t('tickets.delete.kept'), 'info'));
    if (customId.startsWith(TICKET_BUTTON_ID.confirmDelete)) return confirmDelete(interaction, customId.slice(TICKET_BUTTON_ID.confirmDelete.length));

    const ticket = await ticketHere(interaction, t);
    if (!ticket) return;
    // Checked before answering in public, so being turned away is only seen by them
    if (!canHandle(interaction.member, ticket)) return sendError(interaction, t('tickets.actions.staffOnly'));

    switch (customId) {
      case TICKET_BUTTON_ID.claim:
        return answerWithAction(interaction, () => toggleClaim(interaction.guild, ticket.id, interaction.member, t));
      case TICKET_BUTTON_ID.reopen:
        return answerWithAction(interaction, () => reopenTicket(interaction.guild, ticket.id, interaction.member, t));
      case TICKET_BUTTON_ID.delete:
        return askToDelete(interaction, ticket, t);
      default:
        return sendError(interaction, t('system.outdated'));
    }
  },
});
