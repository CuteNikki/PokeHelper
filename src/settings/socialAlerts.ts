import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  channelMention,
  ContainerBuilder,
  type Guild,
  hideLinkEmbed,
  hyperlink,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import { getFeatureSwitches } from 'database/features';
import { getSocialAlert, getSocialAlerts, updateSocialAlert, type SocialAlert } from 'database/socialAlerts';

import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { buildSwitchSection, createSettingsPanel, type SettingsPanel } from 'utility/settings';
import { ALERT_PERMISSIONS, ALERT_POSTS, MAX_SOCIAL_ALERTS } from 'utility/socialAlerts';
import { hasStreams } from 'utility/socialAlerts/message';
import { sourceUrl } from 'utility/socialAlerts/sources';
import { alertPageUrl } from 'utility/site';
import { ThemeColors } from 'utility/theme';

/** Each alert has its own panel, with its ID after this. */
export const ALERT_PANEL_PREFIX = 'alert-';

/** Custom IDs of the buttons and the select around the alert settings, followed by the alert's ID where they act on one. */
export const ALERT_CONFIG_ID = {
  list: 'alertcfg:list',
  /** Turns all alerts on or off at once. */
  toggle: 'alertcfg:toggle',
  open: 'alertcfg-open',
  delete: 'alertcfg:delete:',
  confirmDelete: 'alertcfg:confirm-delete:',
  back: 'alertcfg:back:',
} as const;

/** What an alert follows, as the list and the suggestions name it, like "YouTube: Pallet Town". */
export const alertName = (alert: Pick<SocialAlert, 'platform' | 'label'>, t: Translate) => `${t(`socialAlerts.platforms.${alert.platform}`)}: ${alert.label}`;

/** The settings of an alert: where it posts, who it pings and what of it. Its messages are changed in the dashboard. What it follows stays, as another source is another alert. */
export function getAlertSettings(alertId: string): SettingsPanel {
  return createSettingsPanel<SocialAlert>({
    id: `${ALERT_PANEL_PREFIX}${alertId}`,
    history: { area: 'social-alerts', item: (alert) => alert.label },
    title: (t) => t('socialAlerts.settings.title'),
    permissions: ['ManageGuild'],
    // The custom IDs carry its ID, so make sure it's one of this server
    load: async (guildId) => {
      const alert = await getSocialAlert(alertId);
      return alert?.guildId === guildId ? alert : null;
    },
    notConfigured: (t) => t('socialAlerts.gone'),
    header: (alert, _context, t) =>
      [
        t('socialAlerts.settings.header', { source: hyperlink(alertName(alert, t), hideLinkEmbed(sourceUrl(alert))) }),
        subtext(t('socialAlerts.settings.messages', { url: alertPageUrl(alert.guildId, alert.id) })),
      ].join('\n'),
    footer: (alert, t) => [
      new ButtonBuilder()
        .setCustomId(`${ALERT_CONFIG_ID.delete}${alert.id}`)
        .setLabel(t('socialAlerts.settings.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(ALERT_CONFIG_ID.list)
        .setLabel(t('socialAlerts.settings.back'))
        .setEmoji(buttonIcon('chevron-left'))
        .setStyle(ButtonStyle.Secondary),
    ],
    tips: (t) => t('socialAlerts.settings.tips', { returnObjects: true }),
    settings: [
      {
        type: 'boolean',
        key: 'enabled',
        defaultValue: true,
        label: (t) => t('socialAlerts.settings.enabled.label'),
        description: (t) => t('socialAlerts.settings.enabled.description'),
        get: (alert) => alert.enabled,
        set: (_guildId, enabled) => updateSocialAlert(alertId, { enabled }),
      },
      {
        type: 'channel',
        key: 'channel',
        required: true,
        channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
        botPermissions: ALERT_PERMISSIONS,
        label: (t) => t('socialAlerts.settings.channel.label'),
        description: (t) => t('socialAlerts.settings.channel.description'),
        get: (alert) => alert.channelId,
        set: async (_guildId, channelId) => {
          if (channelId) await updateSocialAlert(alertId, { channelId });
        },
      },
      {
        type: 'role',
        key: 'role',
        label: (t) => t('socialAlerts.settings.role.label'),
        description: (t) => t('socialAlerts.settings.role.description'),
        get: (alert) => alert.roleId,
        set: (_guildId, roleId) => updateSocialAlert(alertId, { roleId }),
      },
      {
        type: 'choice',
        key: 'posts',
        defaultValue: 'all',
        options: ALERT_POSTS.map((posts) => ({ value: posts, label: (t: Translate) => t(`socialAlerts.settings.posts.${posts}`) })),
        label: (t) => t('socialAlerts.settings.posts.label'),
        description: (t) => t('socialAlerts.settings.posts.description'),
        // Only platforms with videos and streams have the choice
        hidden: (alert) => !hasStreams(alert.platform),
        get: (alert) => alert.posts,
        set: (_guildId, posts) => updateSocialAlert(alertId, { posts: posts as SocialAlert['posts'] }),
      },
    ],
  });
}

/** The switch for all alerts, the list of them, and a select to open one. */
export async function renderAlertList(guild: Guild, t: Translate): Promise<ResponsePayload> {
  const [alerts, { socialAlertsEnabled }] = await Promise.all([getSocialAlerts(guild.id), getFeatureSwitches(guild.id)]);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${t('socialAlerts.list.title')}\n${t('socialAlerts.list.description')}`))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(
      buildSwitchSection(t('socialAlerts.list.enabled.label'), t('socialAlerts.list.enabled.description'), socialAlertsEnabled, ALERT_CONFIG_ID.toggle, t),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  if (alerts.length === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('socialAlerts.list.none')));
    return quietMessageOf(container);
  }

  const lines = alerts.map((alert) => {
    const line = t('socialAlerts.list.item', { source: alertName(alert, t), channel: channelMention(alert.channelId) });
    // So it's seen without opening it
    return alert.enabled ? line : `${line} · ${t('socialAlerts.list.off')}`;
  });
  container
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [subtext(t('socialAlerts.list.count', { count: formatNumber(alerts.length, t), max: formatNumber(MAX_SOCIAL_ALERTS, t) })), ...lines].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(ALERT_CONFIG_ID.open)
          .setPlaceholder(t('socialAlerts.list.placeholder'))
          .addOptions(
            alerts.map((alert) =>
              new StringSelectMenuOptionBuilder().setLabel(alertName(alert, t).slice(0, DiscordLimits.optionLabelLength)).setValue(alert.id),
            ),
          ),
      ),
    );
  return quietMessageOf(container);
}
