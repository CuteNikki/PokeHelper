import {
  ApplicationIntegrationType,
  ChannelType,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { ensureGuild } from 'database/guild';
import { countStatsChannels, createStatsChannel, getStatsChannel, getStatsChannels, type StatsKind } from 'database/statsChannels';

import { getStatsSettings, renderStatsList, statsChannelName } from 'settings/statsChannels';

import { formatPermissions } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { getTranslate, guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { createResponse, sendResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';
import { defaultStatsName, makeStatsChannel, MAX_STATS_CHANNELS, missingStatsPermissions, STATS_KINDS } from 'utility/statsChannels';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setName('stats-config')
    .setDescription('Set up channels whose names show numbers of the server')
    .addSubcommand((cmd) =>
      cmd
        .setName('create')
        .setDescription('Make a channel whose name shows a number of the server')
        .addStringOption((option) =>
          option
            .setName('count')
            .setDescription('What its name counts')
            .setRequired(true)
            .addChoices(
              { name: 'Members', value: 'members' },
              { name: 'Humans', value: 'humans' },
              { name: 'Bots', value: 'bots' },
              { name: 'Boosts', value: 'boosts' },
              { name: 'Members with a role', value: 'role' },
            ),
        )
        .addRoleOption((option) => option.setName('role').setDescription('The role whose members it counts, when it counts members with a role'))
        .addChannelOption((option) =>
          option
            .setName('category')
            .setDescription('The category it goes in. Leave it out for the top of the server')
            .addChannelTypes(ChannelType.GuildCategory),
        ),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('settings')
        .setDescription('Change a stats channel, or see them all')
        .addStringOption((option) =>
          option.setName('channel').setDescription('The stats channel to change. Leave it out to see them all').setAutocomplete(true),
        ),
    ),

  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const search = interaction.options.getFocused().toLowerCase();
    const choices = (await getStatsChannels(interaction.guildId))
      .map((row) => ({ name: statsChannelName(row, interaction.guild, t).slice(0, DiscordLimits.optionLabelLength), value: row.id }))
      .filter((choice) => choice.name.toLowerCase().includes(search));
    await interaction.respond(choices.slice(0, DiscordLimits.autocompleteChoices));
  },

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    switch (interaction.options.getSubcommand()) {
      case 'create':
        return handleCreate(interaction);
      case 'settings':
        return handleSettings(interaction);
    }
  },
});

/** Make the channel, named in the server's language, and show its settings to change what it says. */
async function handleCreate(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const { guild } = interaction;
  const kind = interaction.options.getString('count', true) as StatsKind;
  const role = interaction.options.getRole('role');
  const category = interaction.options.getChannel('category', false, [ChannelType.GuildCategory]);
  const error = (text: string) => sendResponse(interaction, createResponse(text, 'error'), { ephemeral: true });

  if (!STATS_KINDS.includes(kind)) return error(t('system.outdated'));
  if (kind === 'role' && !role) return error(t('statsChannels.config.noRole'));
  if ((await countStatsChannels(guild.id)) >= MAX_STATS_CHANNELS) {
    return error(t('statsChannels.config.maximum', { max: formatNumber(MAX_STATS_CHANNELS, t) }));
  }
  const missing = missingStatsPermissions(guild, category?.id ?? null);
  if (missing.length > 0) return error(t('statsChannels.config.permissions', { permissions: formatPermissions(missing, t) }));

  const roleId = kind === 'role' ? (role?.id ?? null) : null;
  const name = defaultStatsName(kind, guildTranslate(guild));
  const row = { kind, roleId, name };
  const channel = await makeStatsChannel(guild, row, category?.id ?? null).catch((reason: unknown) => {
    logger.warn(reason, `Failed to make a stats channel in guild ${guild.id}`);
    return null;
  });
  if (!channel) return error(t('statsChannels.config.failed'));

  await ensureGuild(guild.id);
  const saved = await createStatsChannel(guild.id, { ...row, channelId: channel.id }, channel.name);
  return sendResponse(interaction, await getStatsSettings(saved.id).render(settingsContext(interaction), t), { ephemeral: true });
}

/** Show the settings of a stats channel, or the list of all of them to pick one from. */
async function handleSettings(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const statsId = interaction.options.getString('channel');
  if (!statsId) return sendResponse(interaction, await renderStatsList(interaction.guild, t), { ephemeral: true });

  // What's typed doesn't have to be one of the suggestions
  const row = await getStatsChannel(statsId);
  if (row?.guildId !== interaction.guildId) return sendResponse(interaction, createResponse(t('statsChannels.gone'), 'error'), { ephemeral: true });
  return sendResponse(interaction, await getStatsSettings(row.id).render(settingsContext(interaction), t), { ephemeral: true });
}
