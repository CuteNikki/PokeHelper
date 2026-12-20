import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  channelMention,
  ContainerBuilder,
  type Guild,
  inlineCode,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import { getFeatureSwitches } from 'database/features';
import { getStatsChannel, getStatsChannels, updateStatsChannel, type StatsChannel, type StatsKind } from 'database/statsChannels';

import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { buildSwitchSection, createSettingsPanel, type SettingsPanel } from 'utility/settings';
import { COUNT_PLACEHOLDER, MAX_STATS_CHANNELS, MAX_STATS_NAME_LENGTH, refreshStatsChannels, STATS_KINDS } from 'utility/statsChannels';
import { ThemeColors } from 'utility/theme';

/** Each stats channel has its own panel, with its ID after this. */
export const STATS_PANEL_PREFIX = 'stats-';

/** Custom IDs of the buttons and the select around the stats channel settings, followed by the stats channel's ID where they act on one. */
export const STATS_CONFIG_ID = {
  list: 'statscfg:list',
  /** Turns keeping all of them up to date on or off at once. */
  toggle: 'statscfg:toggle',
  open: 'statscfg-open',
  delete: 'statscfg:delete:',
  confirmDelete: 'statscfg:confirm-delete:',
  back: 'statscfg:back:',
} as const;

/** A stats channel as the list and the suggestions name it: its channel's name, or what it counts while the channel is gone. */
export function statsChannelName(row: StatsChannel, guild: Guild, t: Translate) {
  return guild.channels.cache.get(row.channelId)?.name ?? t(`statsChannels.kinds.${row.kind}`);
}

/** Save a change and show it in the channel's name right away, if Discord lets it be renamed now. */
async function change(guild: Guild | null, id: string, data: Partial<Pick<StatsChannel, 'kind' | 'roleId' | 'name'>>) {
  const row = await updateStatsChannel(id, data);
  if (guild) await refreshStatsChannels(guild, [row]);
}

/** The settings of a stats channel: what it counts and what its name says. */
export function getStatsSettings(statsId: string): SettingsPanel {
  return createSettingsPanel<StatsChannel>({
    id: `${STATS_PANEL_PREFIX}${statsId}`,
    history: { area: 'stats-channels', item: (row) => row.name },
    title: (t) => t('statsChannels.settings.title'),
    permissions: ['ManageChannels'],
    // The custom IDs carry its ID, so make sure it's one of this server
    load: async (guildId) => {
      const row = await getStatsChannel(statsId);
      return row?.guildId === guildId ? row : null;
    },
    notConfigured: (t) => t('statsChannels.gone'),
    header: (row, _context, t) => t('statsChannels.settings.header', { channel: channelMention(row.channelId) }),
    footer: (row, t) => [
      new ButtonBuilder()
        .setCustomId(`${STATS_CONFIG_ID.delete}${row.id}`)
        .setLabel(t('statsChannels.settings.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(STATS_CONFIG_ID.list)
        .setLabel(t('statsChannels.settings.back'))
        .setEmoji(buttonIcon('chevron-left'))
        .setStyle(ButtonStyle.Secondary),
    ],
    tips: (t) => t('statsChannels.settings.tips', { returnObjects: true }),
    settings: [
      {
        type: 'choice',
        key: 'kind',
        label: (t) => t('statsChannels.settings.kind.label'),
        description: (t) => t('statsChannels.settings.kind.description'),
        options: STATS_KINDS.map((kind) => ({ value: kind, label: (t: Translate) => t(`statsChannels.kinds.${kind}`) })),
        select: { placeholder: (t) => t('statsChannels.settings.kind.label') },
        get: (row) => row.kind,
        set: (_guildId, kind, { guild }) => change(guild, statsId, { kind: kind as StatsKind }),
      },
      {
        type: 'role',
        key: 'role',
        required: true,
        label: (t) => t('statsChannels.settings.role.label'),
        description: (t) => t('statsChannels.settings.role.description'),
        hidden: (row) => row.kind !== 'role',
        get: (row) => row.roleId,
        set: (_guildId, roleId, { guild }) => change(guild, statsId, { roleId }),
      },
      {
        type: 'text',
        key: 'name',
        maxLength: MAX_STATS_NAME_LENGTH,
        required: true,
        label: (t) => t('statsChannels.settings.name.label'),
        description: (t) => t('statsChannels.settings.name.description'),
        formatValue: (value) => inlineCode(value),
        validate: (text, t) => (text.includes(COUNT_PLACEHOLDER) ? null : t('statsChannels.settings.name.noCount')),
        get: (row) => row.name,
        set: async (_guildId, name, { guild }) => {
          if (name) await change(guild, statsId, { name });
        },
      },
    ],
  });
}

/** The switch for all stats channels, the list of them, and a select to open one. */
export async function renderStatsList(guild: Guild, t: Translate): Promise<ResponsePayload> {
  const [rows, { statsChannelsEnabled }] = await Promise.all([getStatsChannels(guild.id), getFeatureSwitches(guild.id)]);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${t('statsChannels.list.title')}\n${t('statsChannels.list.description')}`))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(
      buildSwitchSection(t('statsChannels.list.enabled.label'), t('statsChannels.list.enabled.description'), statsChannelsEnabled, STATS_CONFIG_ID.toggle, t),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  if (rows.length === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('statsChannels.list.none')));
    return quietMessageOf(container);
  }

  const lines = rows.map((row) => t('statsChannels.list.item', { channel: channelMention(row.channelId), kind: t(`statsChannels.kinds.${row.kind}`) }));
  container
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [subtext(t('statsChannels.list.count', { count: formatNumber(rows.length, t), max: formatNumber(MAX_STATS_CHANNELS, t) })), ...lines].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(STATS_CONFIG_ID.open)
          .setPlaceholder(t('statsChannels.list.placeholder'))
          .addOptions(
            rows.map((row) =>
              new StringSelectMenuOptionBuilder().setLabel(statsChannelName(row, guild, t).slice(0, DiscordLimits.optionLabelLength)).setValue(row.id),
            ),
          ),
      ),
    );
  return quietMessageOf(container);
}
