import {
  type ButtonInteraction,
  channelMention,
  type Guild,
  type GuildMember,
  LabelBuilder,
  type Message,
  MessageFlags,
  ModalBuilder,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
  TextInputBuilder,
  TextInputStyle,
  userMention,
} from 'discord.js';

import { getFeatureSwitches } from 'database/features';
import { countOpenTickets, createTicket, getTicketType, takeTicketNumber, updateTicket, type TicketAnswer, type TicketTypeWithPanel } from 'database/tickets';

import { formatPermissions } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { KeyedQueue } from 'utility/queue';
import { createResponse, logFailure, sendError } from 'utility/response';
import { code } from 'utility/text';
import { canHaveTicketThreads, type FullPlace, fullPlace, missingTicketPermissions } from 'utility/tickets/access';
import { markTicketOpen } from 'utility/tickets/cache';
import { createTicketChannel, fullPlaceOf, type TicketChannel, ticketName } from 'utility/tickets/channel';
import { postTicketLog } from 'utility/tickets/logs';
import { buildTicketOpeningMessage, MAX_ANSWER_LENGTH } from 'utility/tickets/message';

/** Custom ID of the popup with a type's questions, followed by the type's ID. */
export const TICKET_FORM_PREFIX = 'ticket:form:';
/** The fields of the popup are numbered in the order of the questions. */
const answerId = (index: number) => `answer${index}`;

/** Tickets of the same member are opened one at a time, so two quick clicks can't open more than they're allowed to have. */
const queue = new KeyedQueue();

/** The type a member wants to open a ticket of, or why they can't right now. */
async function checkTicketType(guild: Guild, member: GuildMember, typeId: string, t: Translate): Promise<{ error: string } | { type: TicketTypeWithPanel }> {
  const type = await getTicketType(typeId);
  if (type?.guildId !== guild.id) return { error: t('tickets.open.notFound') };
  // A panel that's off has its buttons disabled, but a message that couldn't be updated may still have them working
  if (!type.panel.enabled || !(await getFeatureSwitches(guild.id)).ticketsEnabled) return { error: t('tickets.open.disabled') };
  if ((await countOpenTickets(type.id, member.id)) >= type.maxOpen)
    return { error: t('tickets.open.limit', { count: type.maxOpen, max: formatNumber(type.maxOpen, t) }) };

  const missing = missingTicketPermissions(guild, type);
  if (missing.length > 0) return { error: t('tickets.open.missingPermissions', { permissions: formatPermissions(missing, t) }) };
  if (type.mode === 'thread' && !canHaveTicketThreads(guild, type.panel.channelId)) return { error: t('tickets.open.noThreads') };
  const full = fullPlace(guild, type);
  if (full) return { error: t(`tickets.open.full.${full}`) };
  return { type };
}

/** The popup with a type's questions, each a field for its answer. */
function buildTicketForm(type: TicketTypeWithPanel): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`${TICKET_FORM_PREFIX}${type.id}`)
    .setTitle(type.name.slice(0, DiscordLimits.modalTitleLength))
    .addLabelComponents(
      type.questions.map((question, index) =>
        new LabelBuilder()
          .setLabel(question.slice(0, DiscordLimits.modalLabelLength))
          .setTextInputComponent(new TextInputBuilder().setCustomId(answerId(index)).setStyle(TextInputStyle.Paragraph).setMaxLength(MAX_ANSWER_LENGTH)),
      ),
    );
}

/** Someone picked a type on a panel: ask its questions first, if it has any, or open the ticket right away. */
export async function startTicket(interaction: ButtonInteraction<'cached'> | StringSelectMenuInteraction<'cached'>, typeId: string) {
  const t = getTranslate(interaction.locale);
  // Checked before the popup, so nobody fills it in for nothing. Quick enough to still show it in time
  const checked = await checkTicketType(interaction.guild, interaction.member, typeId, t);
  if ('error' in checked) return sendError(interaction, checked.error);
  if (checked.type.questions.length > 0) return interaction.showModal(buildTicketForm(checked.type));

  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  return interaction.editReply(await openTicket(interaction.member, checked.type.id, [], t));
}

/** The questions of a type were answered: open the ticket with the answers. */
export async function handleTicketForm(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

  const type = await getTicketType(interaction.customId.slice(TICKET_FORM_PREFIX.length));
  // The questions as they are now, which may have changed while the popup was open. A question added since wasn't asked
  const answers = (type?.questions ?? []).flatMap((question, index) => {
    const field = interaction.fields.fields.get(answerId(index));
    return field && 'value' in field && typeof field.value === 'string' ? [{ question, answer: field.value.trim() }] : [];
  });
  return interaction.editReply(await openTicket(interaction.member, interaction.customId.slice(TICKET_FORM_PREFIX.length), answers, t));
}

/** Open a ticket for a member, checked again as a lot can change while a popup is open. Returns what to tell them. */
async function openTicket(member: GuildMember, typeId: string, answers: TicketAnswer[], t: Translate) {
  const { guild } = member;
  return queue.run(`${guild.id}:${member.id}`, async () => {
    const checked = await checkTicketType(guild, member, typeId, t);
    if ('error' in checked) return createResponse(checked.error, 'error');
    const made = await makeTicket(guild, member, checked.type, answers);
    if ('channel' in made) return createResponse(t('tickets.open.success', { channel: channelMention(made.channel.id) }), 'success');
    return createResponse(t(made.full ? `tickets.open.full.${made.full}` : 'tickets.open.failed'), 'error');
  });
}

/** Post a ticket's first message. When Discord refuses the one a server made, it's the default one, so a ticket always has its buttons. */
async function postOpeningMessage(
  channel: TicketChannel,
  member: GuildMember,
  type: TicketTypeWithPanel,
  number: number,
  answers: TicketAnswer[],
  t: Translate,
): Promise<Message> {
  try {
    return await channel.send(await buildTicketOpeningMessage(member, type, number, answers, t));
  } catch (error) {
    if (type.message === null) throw error;
    logger.warn(error, `Failed to post the message of ticket type ${type.id}, posting the default one`);
    return channel.send(await buildTicketOpeningMessage(member, { ...type, message: null }, number, answers, t));
  }
}

/** Make a ticket's channel, save it and post its first message. If Discord refused to make the channel, what's full, or null if it's something else. */
async function makeTicket(
  guild: Guild,
  member: GuildMember,
  type: TicketTypeWithPanel,
  answers: TicketAnswer[],
): Promise<{ channel: TicketChannel } | { full: FullPlace | null }> {
  // Everything in the ticket is in the server's language, as the staff read it too
  const gt = guildTranslate(guild);
  const number = await takeTicketNumber(guild.id);
  const name = ticketName(type.nameFormat ?? gt('tickets.defaults.nameFormat'), { number, type: type.name, user: member.user.username });

  let channel: TicketChannel;
  try {
    channel = await createTicketChannel(guild, type, name, member.id, number);
  } catch (error) {
    const full = fullPlaceOf(error);
    // Nothing the bot can do about a full server
    if (!full) logger.error(error, `Failed to make the channel of ticket #${number} in guild ${guild.id}`);
    return { full };
  }

  let ticketId: string;
  try {
    ticketId = (await createTicket({ guildId: guild.id, typeId: type.id, number, channelId: channel.id, openerId: member.id, answers })).id;
  } catch (error) {
    // Without its record, nothing could close the channel, so it's taken down again
    logger.error(error, `Failed to save ticket #${number} in guild ${guild.id}`);
    await channel.delete().catch(logFailure(`Failed to delete the channel of the unsaved ticket #${number}`));
    return { full: null };
  }
  markTicketOpen(channel.id);

  // The ticket works without its first message, so a problem with it only gets logged
  try {
    const message = await postOpeningMessage(channel, member, type, number, answers, gt);
    await updateTicket(ticketId, { messageId: message.id });
  } catch (error) {
    logger.error(error, `Failed to post the first message of ticket #${number} in guild ${guild.id}`);
  }

  await postTicketLog(
    guild,
    type,
    gt('tickets.logs.opened', { number, type: code(type.name), user: userMention(member.id), channel: channelMention(channel.id) }),
    'info',
  );
  return { channel };
}
