import { ApplicationIntegrationType, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getTicketsSince, getTicketTypeNames } from 'database/tickets';

import { DAY } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import { sendResponse } from 'utility/response';
import { computeTicketStats, renderTicketStats } from 'utility/tickets/stats';

/** The periods the stats can cover, in days, and all time. */
const PERIODS = { week: 7, month: 30, all: null } as const;
type Period = keyof typeof PERIODS;

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('ticket-stats')
    .setDescription('See how many tickets were opened, how fast they were answered and how they were rated')
    .addStringOption((option) =>
      option
        .setName('period')
        .setDescription('Which tickets to count, by when they were opened. All time if left out')
        .addChoices({ name: 'Last 7 days', value: 'week' }, { name: 'Last 30 days', value: 'month' }, { name: 'All time', value: 'all' }),
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
    const t = getTranslate(interaction.locale);
    const option = interaction.options.getString('period');
    const period: Period = option === 'week' || option === 'month' ? option : 'all';
    const days = PERIODS[period];

    const [tickets, typeNames] = await Promise.all([
      getTicketsSince(interaction.guildId, days === null ? null : new Date(Date.now() - days * DAY)),
      getTicketTypeNames(interaction.guildId),
    ]);
    return sendResponse(interaction, renderTicketStats(computeTicketStats(tickets), typeNames, t(`tickets.stats.periods.${period}`), t), { ephemeral: true });
  },
});
