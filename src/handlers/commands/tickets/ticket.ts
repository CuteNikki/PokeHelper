import {
  ApplicationIntegrationType,
  type ChatInputCommandInteraction,
  ContainerBuilder,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
  TextDisplayBuilder,
} from 'discord.js';

import { Command } from 'classes/base/command';

import type { TicketPriority } from 'database/tickets';

import { getTranslate, guildTranslate } from 'utility/i18next';
import { messageOf, sendError } from 'utility/response';
import { ThemeColors } from 'utility/theme';
import {
  addTicketMember,
  canHandle,
  MAX_CLOSE_REASON_LENGTH,
  MAX_TICKET_NAME_LENGTH,
  removeTicketMember,
  renameTicket,
  reopenTicket,
  setTicketPriority,
  toggleClaim,
} from 'utility/tickets/actions';
import { findTicketChannel } from 'utility/tickets/channel';
import { answerWithAction, answerWithClose, askToDelete, ticketHere } from 'utility/tickets/interactions';
import { makeTranscript, transcriptFileComponents } from 'utility/tickets/transcript';

const PRIORITIES: TicketPriority[] = ['low', 'normal', 'high'];

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setName('ticket')
    .setDescription('Handle the ticket you use it in')
    .addSubcommand((cmd) =>
      cmd
        .setName('close')
        .setDescription('Close this ticket')
        .addStringOption((option) =>
          option.setName('reason').setDescription('Why it is closed, shown in the ticket and its log').setMaxLength(MAX_CLOSE_REASON_LENGTH),
        ),
    )
    .addSubcommand((cmd) => cmd.setName('reopen').setDescription('Open this closed ticket again'))
    .addSubcommand((cmd) => cmd.setName('claim').setDescription('Take this ticket on, so the team knows you are on it'))
    .addSubcommand((cmd) => cmd.setName('unclaim').setDescription('Let go of this ticket, so someone else can take it on'))
    .addSubcommand((cmd) =>
      cmd
        .setName('add')
        .setDescription('Let someone into this ticket')
        .addUserOption((option) => option.setName('user').setDescription('Who to let in').setRequired(true)),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('remove')
        .setDescription('Take someone you added back out of this ticket')
        .addUserOption((option) => option.setName('user').setDescription('Who to take out').setRequired(true)),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('rename')
        .setDescription('Rename this ticket')
        .addStringOption((option) => option.setName('name').setDescription('The new name').setMaxLength(MAX_TICKET_NAME_LENGTH).setRequired(true)),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('priority')
        .setDescription('Set how urgent this ticket is')
        .addStringOption((option) =>
          option
            .setName('level')
            .setDescription('How urgent it is')
            .setRequired(true)
            .addChoices({ name: 'Low', value: 'low' }, { name: 'Normal', value: 'normal' }, { name: 'High', value: 'high' }),
        ),
    )
    .addSubcommand((cmd) => cmd.setName('transcript').setDescription('Get the transcript of this ticket so far, only you see it'))
    .addSubcommand((cmd) => cmd.setName('delete').setDescription('Delete the channel of this closed ticket')),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const ticket = await ticketHere(interaction, t);
    if (!ticket) return;

    const subcommand = interaction.options.getSubcommand();
    // Whoever opened it can close it, everything else is for staff, which is checked before answering in public
    if (subcommand === 'close') return answerWithClose(interaction, ticket, interaction.options.getString('reason')?.trim() || null, t);
    if (!canHandle(interaction.member, ticket)) return sendError(interaction, t('tickets.actions.staffOnly'));

    const { guild, member } = interaction;
    switch (subcommand) {
      case 'reopen':
        return answerWithAction(interaction, () => reopenTicket(guild, ticket.id, member, t));
      case 'claim':
        return answerWithAction(interaction, () => toggleClaim(guild, ticket.id, member, t, true));
      case 'unclaim':
        return answerWithAction(interaction, () => toggleClaim(guild, ticket.id, member, t, false));
      case 'add':
        return answerWithAction(interaction, () => addTicketMember(guild, ticket.id, member, interaction.options.getUser('user', true).id, t));
      case 'remove':
        return answerWithAction(interaction, () => removeTicketMember(guild, ticket.id, member, interaction.options.getUser('user', true).id, t));
      case 'rename':
        return answerWithAction(interaction, () => renameTicket(guild, ticket.id, member, interaction.options.getString('name', true).trim(), t));
      case 'priority': {
        const level = interaction.options.getString('level', true);
        const priority = PRIORITIES.find((candidate) => candidate === level) ?? 'normal';
        return answerWithAction(interaction, () => setTicketPriority(guild, ticket.id, member, priority, t));
      }
      case 'transcript':
        return sendTranscript(interaction, ticket);
      case 'delete':
        return askToDelete(interaction, ticket, t);
    }
  },
});

/** The transcript of a ticket so far, only for whoever asked, like to look something up without closing it. */
async function sendTranscript(interaction: ChatInputCommandInteraction<'cached'>, ticket: Parameters<typeof makeTranscript>[1]) {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const channel = findTicketChannel(interaction.guild, ticket.channelId);
  if (!channel) return sendError(interaction, t('tickets.actions.channelGone'));
  const transcript = await makeTranscript(channel, ticket, guildTranslate(interaction.guild));
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('tickets.transcript.ready', { count: transcript.messageCount })))
    .addFileComponents(transcriptFileComponents(transcript.files));
  return interaction.editReply({ ...messageOf(container), files: transcript.files });
}
