import { ApplicationIntegrationType, InteractionContextType, SlashCommandBuilder } from 'discord.js';

import { Command } from 'classes/base/command';

import { getGuildLevelingConfiguration } from 'database/leveling';
import { getRounds } from 'database/levelingRounds';

import { getTranslate } from 'utility/i18next';
import { ALL_TIME } from 'utility/leveling/boards';
import { buildLeaderboard } from 'utility/leveling/leaderboard';
import { roundName } from 'utility/leveling/rounds';
import { sendError } from 'utility/response';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setName('leaderboard')
    .setDescription('Check the server leaderboard for levels and XP.')
    .addIntegerOption((option) => option.setName('page').setDescription('The page number of the leaderboard to view.').setRequired(false).setMinValue(1))
    .addStringOption((option) =>
      option.setName('period').setDescription('Which leaderboard to view. Defaults to all-time.').setRequired(false).setAutocomplete(true),
    )
    .addBooleanOption((option) =>
      option.setName('text').setDescription('Show the leaderboard as text instead of an image, like for screen readers.').setRequired(false),
    ),
  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const typed = interaction.options.getFocused().trim().toLowerCase();
    const choices = [
      { name: t('leveling.leaderboard.allTime'), value: ALL_TIME },
      ...(await getRounds(interaction.guildId)).map((round) => ({ name: roundName(round, t), value: round.id })),
    ];
    await interaction.respond(choices.filter(({ name }) => name.toLowerCase().includes(typed)));
  },
  async execute(interaction) {
    if (!interaction.inCachedGuild()) {
      return;
    }

    const t = getTranslate(interaction.locale);

    // Checked before answering, so this only goes to whoever asked instead of everyone
    const levelingConfig = await getGuildLevelingConfiguration(interaction.guildId);
    if (!levelingConfig?.enabled) return sendError(interaction, t('leveling.disabled'));

    await interaction.deferReply();
    // What's typed doesn't have to be one of the suggestions, so a round's name is fine too
    const typed = interaction.options.getString('period') ?? ALL_TIME;
    // Not for all-time, which a round could be called too
    const named =
      typed === ALL_TIME ? undefined : (await getRounds(interaction.guildId)).find((round) => roundName(round, t).toLowerCase() === typed.trim().toLowerCase());
    const view = {
      page: interaction.options.getInteger('page') || 1,
      sortOrder: 'desc' as const,
      period: named?.id ?? typed,
      text: interaction.options.getBoolean('text') || false,
    };
    await interaction.editReply(await buildLeaderboard(view, interaction.guild, t));
  },
});
