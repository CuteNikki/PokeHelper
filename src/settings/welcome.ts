import { ButtonBuilder, ButtonStyle, ChannelType, inlineCode } from 'discord.js';

import { getOrCreateGuildWelcome, updateGuildWelcome, type GuildWelcome } from 'database/welcome';

import { DiscordLimits } from 'utility/discordLimits';
import { buttonIcon } from 'utility/emojis';
import { createSettingsPanel, type Setting } from 'utility/settings';
import { ThemeColors } from 'utility/theme';
import { mentionsToNames, mentionTargets, namesToMentions } from 'utility/welcome/mentions';
import { THUMBNAIL_OPTIONS, WELCOME_CHANNEL_PERMISSIONS, WELCOME_KINDS, type WelcomeKind, welcomeSettingsOf } from 'utility/welcome/message';
import { isImageInput } from 'utility/welcome/placeholders';

/** Custom IDs of the buttons under the panel. Preview has the kind of message after it. */
export const WELCOME_CUSTOM_ID = {
  preview: 'welcome:preview:',
  placeholders: 'welcome:placeholders',
} as const;

/** The longest link or picture placeholder for the image. */
const MAX_IMAGE_LENGTH = 500;
/** A color as typed, like `#3B4CCA`, with or without the #. */
const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

/** A color typed as a hex code, or null if it isn't one. */
export function parseColor(text: string): number | null {
  const hex = HEX_COLOR.exec(text.trim())?.[1];
  return hex ? parseInt(hex, 16) : null;
}

export const formatColor = (color: number) => `#${color.toString(16).padStart(6, '0').toUpperCase()}`;

/** The settings of one kind of message, all on its own page. */
function kindSettings(kind: WelcomeKind): Setting<GuildWelcome>[] {
  const of = (config: GuildWelcome) => welcomeSettingsOf(config, kind);
  const update = (guildId: string, data: Partial<GuildWelcome>) => updateGuildWelcome(guildId, data);

  return [
    {
      type: 'boolean',
      key: `${kind}Enabled`,
      category: kind,
      defaultValue: true,
      label: (t) => t(`welcome.settings.${kind}.enabled.label`),
      description: (t) => t(`welcome.settings.${kind}.enabled.description`),
      get: (config) => of(config).enabled,
      set: (guildId, enabled) => update(guildId, { [`${kind}Enabled`]: enabled }),
    },
    {
      type: 'channel',
      key: `${kind}Channel`,
      category: kind,
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
      botPermissions: WELCOME_CHANNEL_PERMISSIONS,
      label: (t) => t(`welcome.settings.${kind}.channel.label`),
      description: (t) => t(`welcome.settings.${kind}.channel.description`),
      get: (config) => of(config).channelId,
      set: (guildId, channelId) => update(guildId, { [`${kind}ChannelId`]: channelId }),
    },
    {
      type: 'text',
      key: `${kind}Text`,
      category: kind,
      maxLength: DiscordLimits.messageTextLength,
      paragraph: true,
      label: (t) => t(`welcome.settings.${kind}.text.label`),
      description: (t) => t(`welcome.settings.${kind}.text.description`),
      defaultText: (t) => t(`welcome.defaults.${kind}`),
      editValue: (text, context) => (context.guild ? mentionsToNames(text, mentionTargets(context.guild)) : text),
      get: (config) => of(config).text,
      set: (guildId, text, context) =>
        update(guildId, { [`${kind}Text`]: text && context.guild ? namesToMentions(text, mentionTargets(context.guild)) : text }),
    },
    {
      type: 'text',
      key: `${kind}Image`,
      category: kind,
      maxLength: MAX_IMAGE_LENGTH,
      label: (t) => t('welcome.settings.image.label'),
      description: (t) => t('welcome.settings.image.description'),
      placeholder: (t) => t('welcome.settings.image.placeholder'),
      validate: (text, t) => (isImageInput(text) ? null : t('welcome.settings.image.invalid')),
      get: (config) => of(config).image,
      set: (guildId, image) => update(guildId, { [`${kind}Image`]: image ? image.trim() : null }),
    },
    {
      type: 'choice',
      key: `${kind}Thumbnail`,
      category: kind,
      defaultValue: 'member',
      options: THUMBNAIL_OPTIONS.map((value) => ({ value, label: (t) => t(`welcome.settings.thumbnail.options.${value}`) })),
      label: (t) => t('welcome.settings.thumbnail.label'),
      description: (t) => t('welcome.settings.thumbnail.description'),
      get: (config) => of(config).thumbnail,
      set: (guildId, thumbnail) => update(guildId, { [`${kind}Thumbnail`]: thumbnail }),
    },
    {
      type: 'text',
      key: `${kind}Color`,
      category: kind,
      maxLength: 7,
      label: (t) => t('welcome.settings.color.label'),
      description: (t) => t('welcome.settings.color.description'),
      defaultText: () => formatColor(ThemeColors.info),
      formatValue: (value) => inlineCode(value),
      validate: (text, t) => (parseColor(text) === null ? t('welcome.settings.color.invalid') : null),
      get: (config) => {
        const color = of(config).color;
        return color === null ? null : formatColor(color);
      },
      set: (guildId, text) => update(guildId, { [`${kind}Color`]: text ? parseColor(text) : null }),
    },
    {
      type: 'boolean',
      key: `${kind}Bots`,
      category: kind,
      defaultValue: false,
      label: (t) => t(`welcome.settings.${kind}.bots.label`),
      description: (t) => t(`welcome.settings.${kind}.bots.description`),
      get: (config) => of(config).bots,
      set: (guildId, bots) => update(guildId, { [`${kind}Bots`]: bots }),
    },
  ];
}

export const welcomeSettings = createSettingsPanel<GuildWelcome>({
  id: 'welcome',
  title: (t) => t('welcome.settings.title'),
  permissions: ['ManageGuild'],
  categories: [
    { id: 'welcome', label: (t) => t('welcome.settings.categories.welcome'), icon: 'user-plus' },
    { id: 'leave', label: (t) => t('welcome.settings.categories.leave'), icon: 'user-minus' },
  ],
  // Made without channels, so there's always something to show and nothing is posted until one is picked
  load: getOrCreateGuildWelcome,
  notConfigured: (t) => t('welcome.settings.title'),
  header: (config, _context, t) => (config.welcomeChannelId || config.leaveChannelId ? null : t('welcome.settings.noChannel')),
  tips: (t) => t('welcome.tips', { returnObjects: true }),
  footer: (_config, t, page) => [
    new ButtonBuilder()
      .setCustomId(`${WELCOME_CUSTOM_ID.preview}${page}`)
      .setLabel(t('welcome.settings.preview'))
      .setEmoji(buttonIcon('eye'))
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(WELCOME_CUSTOM_ID.placeholders)
      .setLabel(t('welcome.settings.placeholders'))
      .setEmoji(buttonIcon('file-text'))
      .setStyle(ButtonStyle.Secondary),
  ],
  settings: WELCOME_KINDS.flatMap(kindSettings),
});
