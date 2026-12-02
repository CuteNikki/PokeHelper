import {
  ActionRowBuilder,
  ButtonBuilder,
  type ButtonInteraction,
  ButtonStyle,
  ContainerBuilder,
  type Guild,
  TextDisplayBuilder,
  userMention,
} from 'discord.js';

import { getTicket, rateTicket, type Ticket } from 'database/tickets';

import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { createResponse, messageOf, sendError } from 'utility/response';
import { ThemeColors } from 'utility/theme';
import { postTicketLog } from 'utility/tickets/logs';

/** Custom ID of the rating buttons, followed by the ticket's ID and the stars, as they're in DMs, where there's no channel to find it by. */
export const TICKET_RATE_PREFIX = 'ticket:rate:';
const MAX_STARS = 5;

/** A rating as stars, like ★★★★☆. */
export const formatStars = (stars: number) => `${'★'.repeat(stars)}${'☆'.repeat(MAX_STARS - stars)}`;

/** The rating message: what it's about, and a button for each number of stars. */
function buildRatingMessage(guild: Guild, ticket: Ticket, t: Translate) {
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('tickets.rating.question', { number: ticket.number, server: guild.name })))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        Array.from({ length: MAX_STARS }, (_, index) =>
          new ButtonBuilder()
            .setCustomId(`${TICKET_RATE_PREFIX}${ticket.id}:${index + 1}`)
            .setLabel(String(index + 1))
            .setEmoji('⭐')
            .setStyle(ButtonStyle.Secondary),
        ),
      ),
    );
  return messageOf(container);
}

/** Ask whoever opened a closed ticket to rate it, in their DMs, in the server's language. Someone who doesn't take DMs from the server isn't asked. */
export async function sendTicketRating(guild: Guild, ticket: Ticket) {
  const user = await guild.client.users.fetch(ticket.openerId).catch(() => null);
  await user
    ?.send(buildRatingMessage(guild, ticket, guildTranslate(guild)))
    .catch((error: unknown) => logger.debug(error, `Couldn't ask ${ticket.openerId} to rate ticket #${ticket.number}`));
}

/** A rating button was clicked: save the rating, once, and post it in the type's log channel. */
export async function handleTicketRating(interaction: ButtonInteraction) {
  const t = getTranslate(interaction.locale);
  const [ticketId, stars] = interaction.customId.slice(TICKET_RATE_PREFIX.length).split(':');
  const rating = Number(stars);
  const ticket = ticketId ? await getTicket(ticketId) : null;
  if (!ticket || !Number.isInteger(rating) || rating < 1 || rating > MAX_STARS) return sendError(interaction, t('tickets.rating.notFound'));
  if (ticket.openerId !== interaction.user.id) return sendError(interaction, t('tickets.rating.notYours'));

  // Only the first rating counts, also when the buttons are clicked twice quickly
  if (!(await rateTicket(ticket.id, rating))) return interaction.update(createResponse(t('tickets.rating.already'), 'info'));
  await interaction.update(createResponse(t('tickets.rating.thanks', { stars: formatStars(rating) }), 'success'));

  const guild = interaction.client.guilds.cache.get(ticket.guildId);
  if (guild) {
    const gt = guildTranslate(guild);
    await postTicketLog(
      guild,
      ticket.type,
      gt('tickets.logs.rated', { number: ticket.number, user: userMention(ticket.openerId), stars: formatStars(rating) }),
      'info',
    );
  }
}
