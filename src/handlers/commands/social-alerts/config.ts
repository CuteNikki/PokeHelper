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

import { isUniqueViolation } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { countSocialAlerts, createSocialAlert, getSocialAlert, getSocialAlerts, type AlertPlatform } from 'database/socialAlerts';

import { alertName, getAlertSettings, renderAlertList } from 'settings/socialAlerts';

import { formatPermissions } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendResponse } from 'utility/response';
import { missingBotPermissions, settingsContext } from 'utility/settings';
import { ALERT_PERMISSIONS, ALL_ALERT_PLATFORMS, itemsOutNow, MAX_SOCIAL_ALERTS, MAX_SOURCE_LENGTH } from 'utility/socialAlerts';
import { resolveSource } from 'utility/socialAlerts/sources';

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setName('alert-config')
    .setDescription('Post in a channel when something new comes out on YouTube, Twitch, Kick, Bluesky and more')
    .addSubcommand((cmd) =>
      cmd
        .setName('create')
        .setDescription('Follow a YouTube, Twitch or Kick channel, a Bluesky account, an artist, a podcast or a feed')
        .addStringOption((option) =>
          option
            .setName('platform')
            .setDescription('Where it comes from')
            .setRequired(true)
            .addChoices(
              { name: 'YouTube', value: 'youtube' },
              { name: 'Twitch', value: 'twitch' },
              { name: 'Kick', value: 'kick' },
              { name: 'Bluesky', value: 'bluesky' },
              { name: 'RSS feed', value: 'rss' },
              { name: 'Music', value: 'music' },
              { name: 'Podcast', value: 'podcast' },
            ),
        )
        .addStringOption((option) =>
          option
            .setName('source')
            .setDescription("The YouTube @handle or link, Twitch or Kick name, Bluesky handle, artist, podcast, or feed's address")
            .setRequired(true)
            .setMaxLength(MAX_SOURCE_LENGTH),
        )
        .addChannelOption((option) =>
          option.setName('channel').setDescription('Where it posts').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
        )
        .addRoleOption((option) => option.setName('role').setDescription('Who it pings')),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('settings')
        .setDescription('Change an alert, or see them all')
        .addStringOption((option) => option.setName('alert').setDescription('The alert to change. Leave it out to see them all').setAutocomplete(true)),
    ),

  async autocomplete(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const search = interaction.options.getFocused().toLowerCase();
    const choices = (await getSocialAlerts(interaction.guildId))
      .map((alert) => ({ name: alertName(alert, t).slice(0, DiscordLimits.optionLabelLength), value: alert.id }))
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

/** Look up what to follow, note what's out already as seen, and show the alert's settings. */
async function handleCreate(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const { guild } = interaction;
  const platform = interaction.options.getString('platform', true) as AlertPlatform;
  const input = interaction.options.getString('source', true);
  const channel = interaction.options.getChannel('channel', true, [ChannelType.GuildText, ChannelType.GuildAnnouncement]);
  const role = interaction.options.getRole('role');
  const error = (text: string) => sendResponse(interaction, createResponse(text, 'error'), { ephemeral: true });

  if (!(ALL_ALERT_PLATFORMS as readonly string[]).includes(platform)) return error(t('system.outdated'));
  if ((await countSocialAlerts(guild.id)) >= MAX_SOCIAL_ALERTS) return error(t('socialAlerts.config.maximum', { max: formatNumber(MAX_SOCIAL_ALERTS, t) }));
  const missing = missingBotPermissions(guild, channel.id, ALERT_PERMISSIONS);
  if (missing.length > 0) return error(t('socialAlerts.config.permissions', { channel: channel.toString(), permissions: formatPermissions(missing, t) }));

  const resolved = await resolveSource(platform, input);
  if (!resolved) return error(t(`socialAlerts.config.notFound.${platform}`));
  const items = await itemsOutNow(platform, resolved.source);

  await ensureGuild(guild.id);
  try {
    const alert = await createSocialAlert(guild.id, {
      ...resolved,
      platform,
      channelId: channel.id,
      roleId: role?.id ?? null,
      seen: items.map(({ id }) => id),
    });
    return sendResponse(interaction, await getAlertSettings(alert.id).render(settingsContext(interaction), t), { ephemeral: true });
  } catch (reason) {
    if (isUniqueViolation(reason)) return error(t('socialAlerts.config.taken'));
    throw reason;
  }
}

/** Show the settings of an alert, or the list of all of them to pick one from. */
async function handleSettings(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const t = getTranslate(interaction.locale);
  const alertId = interaction.options.getString('alert');
  if (!alertId) return sendResponse(interaction, await renderAlertList(interaction.guild, t), { ephemeral: true });

  // What's typed doesn't have to be one of the suggestions
  const alert = await getSocialAlert(alertId);
  if (alert?.guildId !== interaction.guildId) return sendResponse(interaction, createResponse(t('socialAlerts.gone'), 'error'), { ephemeral: true });
  return sendResponse(interaction, await getAlertSettings(alert.id).render(settingsContext(interaction), t), { ephemeral: true });
}
