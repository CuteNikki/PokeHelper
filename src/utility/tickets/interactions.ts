import type { ButtonInteraction, ChatInputCommandInteraction, ModalSubmitInteraction } from 'discord.js';

import { getTicketByChannel, type TicketWithType } from 'database/tickets';

import { buildQuestion } from 'utility/confirm';
import { getTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { buildTextModal } from 'utility/modal';
import { createResponse, replaceWithError, sendError, sendResponse } from 'utility/response';
import { type ActionResult, canHandle, closeTicket, deleteTicketChannel, MAX_CLOSE_REASON_LENGTH } from 'utility/tickets/actions';
import { TICKET_BUTTON_ID } from 'utility/tickets/message';

/** Custom ID of the popup that asks why a ticket is closed. It finds its ticket by the channel, like the buttons. */
export const TICKET_CLOSE_MODAL_ID = 'ticket:close-reason';
/** Custom ID of the button that keeps a ticket instead of deleting it. */
export const TICKET_KEEP_ID = 'ticket:keep';
const REASON_INPUT_ID = 'reason';

/** Something used in a ticket: one of its buttons, /ticket, or the popup asking why it's closed. */
export type TicketInteraction = ButtonInteraction<'cached'> | ChatInputCommandInteraction<'cached'> | ModalSubmitInteraction<'cached'>;

/** The ticket of the channel something was used in, or null after telling them it isn't one. */
export async function ticketHere(interaction: TicketInteraction, t: Translate): Promise<TicketWithType | null> {
  const ticket = interaction.channelId ? await getTicketByChannel(interaction.channelId) : null;
  if (ticket?.guildId === interaction.guildId) return ticket;
  await sendError(interaction, t('tickets.actions.notTicket'));
  return null;
}

/**
 * Run an action and answer with what it posts, so the ticket shows who did what. The answer is public, and deferred so whatever it
 * needs to load doesn't run out the 3 seconds Discord gives. An error replaces it with one only they see.
 */
export async function answerWithAction(interaction: TicketInteraction, action: () => Promise<ActionResult>) {
  await interaction.deferReply();
  const result = await action().catch((error: unknown): ActionResult => {
    logger.error(error, `Failed a ticket action in channel ${interaction.channelId} of guild ${interaction.guildId}`);
    return { error: getTranslate(interaction.locale)('tickets.actions.failed') };
  });
  if ('error' in result) return replaceWithError(interaction, result.error);
  return interaction.editReply(result.post);
}

/** Close a ticket, answering with the closing message, which has to be there before a thread is locked. */
export async function answerWithClose(interaction: TicketInteraction, ticket: TicketWithType, reason: string | null, t: Translate) {
  await interaction.deferReply();
  const result = await closeTicket(interaction.guild, ticket.id, interaction.member, reason, t, (payload) => interaction.editReply(payload)).catch(
    (error: unknown) => {
      logger.error(error, `Failed to close ticket #${ticket.number} in guild ${ticket.guildId}`);
      return { error: t('tickets.actions.failed') };
    },
  );
  if ('error' in result) return replaceWithError(interaction, result.error);
}

/** Ask why a ticket is closed, which can be left empty. Checked first, so nobody types a reason for nothing. */
export async function askToClose(interaction: ButtonInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  const ticket = await ticketHere(interaction, t);
  if (!ticket) return;
  if (ticket.status === 'closed') return sendError(interaction, t('tickets.actions.alreadyClosed'));
  if (interaction.user.id !== ticket.openerId && !canHandle(interaction.member, ticket)) return sendError(interaction, t('tickets.actions.notAllowedClose'));
  return interaction.showModal(
    buildTextModal({
      customId: TICKET_CLOSE_MODAL_ID,
      title: t('tickets.close.title', { number: ticket.number }),
      label: t('tickets.close.label'),
      placeholder: t('tickets.close.placeholder'),
      inputId: REASON_INPUT_ID,
      maxLength: MAX_CLOSE_REASON_LENGTH,
      optional: true,
      paragraph: true,
    }),
  );
}

/** The popup asking why a ticket is closed was sent. */
export async function handleCloseModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  const ticket = await ticketHere(interaction, t);
  if (!ticket) return;
  return answerWithClose(interaction, ticket, interaction.fields.getTextInputValue(REASON_INPUT_ID).trim() || null, t);
}

/** Ask whether to delete a closed ticket's channel, which only whoever asked sees. */
export async function askToDelete(interaction: TicketInteraction, ticket: TicketWithType, t: Translate) {
  if (!canHandle(interaction.member, ticket)) return sendError(interaction, t('tickets.actions.staffOnly'));
  if (ticket.status === 'open') return sendError(interaction, t('tickets.actions.closeFirst'));
  const question = buildQuestion(
    { question: t('tickets.delete.question', { number: ticket.number }), confirm: t('tickets.delete.confirm'), cancel: t('tickets.delete.cancel') },
    { confirm: `${TICKET_BUTTON_ID.confirmDelete}${ticket.id}`, cancel: TICKET_KEEP_ID },
  );
  return sendResponse(interaction, question, { ephemeral: true });
}

/** Deleting was confirmed. The channel goes with the question, so it's only answered when it can't be deleted. */
export async function confirmDelete(interaction: ButtonInteraction<'cached'>, ticketId: string) {
  const t = getTranslate(interaction.locale);
  await interaction.update(createResponse(t('tickets.delete.deleting'), 'info'));
  const result = await deleteTicketChannel(interaction.guild, ticketId, interaction.member, t);
  if ('error' in result) await interaction.editReply(createResponse(result.error, 'error')).catch(() => null);
}
