import { ButtonBuilder, ButtonStyle, ChannelType, inlineCode } from 'discord.js';

import { changeWelcomeContent, getOrCreateWelcomeConfig, updateJoinRoles, updateWelcomeMessage, type WelcomeConfig, type WelcomeKind } from 'database/welcome';

import { CARD_PRESET_IDS, cardPresets, presetOf } from 'utility/cards/presets';
import { cardWords } from 'utility/cards/words';
import { DiscordLimits } from 'utility/discordLimits';
import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { buttonIcon } from 'utility/emojis';
import { createSettingsPanel, type Setting } from 'utility/settings';
import { welcomePageUrl } from 'utility/site';
import { simpleParts, type SimpleParts, withSimpleParts } from 'utility/welcome/content';
import { mentionsToNames, mentionTargets, namesToMentions } from 'utility/welcome/mentions';
import { DEFAULT_WELCOME_COLORS, WELCOME_CHANNEL_PERMISSIONS, WELCOME_KINDS } from 'utility/welcome/message';
import { isImageInput } from 'utility/welcome/placeholders';

/** Custom IDs of the buttons under the panel. Preview has the kind of message after it. */
export const WELCOME_CUSTOM_ID = {
  preview: 'welcome:preview:',
  placeholders: 'welcome:placeholders',
  giveRoles: 'welcome:give-roles',
} as const;

/** The longest link or picture placeholder for the pictures. */
const MAX_PICTURE_LENGTH = 500;
/** The drawn card setting's value for a message without one, and for a card designed on the dashboard. */
const NO_CARD = 'none';
const OWN_CARD = 'own';
/** A color as typed, like `#3B4CCA`, with or without the #. */
const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

/** A color typed as a hex code, or null if it isn't one. */
export function parseColor(text: string): number | null {
  const hex = HEX_COLOR.exec(text.trim())?.[1];
  return hex ? parseInt(hex, 16) : null;
}

export const formatColor = (color: number) => `#${color.toString(16).padStart(6, '0').toUpperCase()}`;

/** The settings of one kind of message, all on its own page. */
function kindSettings(kind: WelcomeKind): Setting<WelcomeConfig>[] {
  const of = (config: WelcomeConfig) => config[kind];
  const update = (guildId: string, data: Parameters<typeof updateWelcomeMessage>[2]) => updateWelcomeMessage(guildId, kind, data);
  const parts = (config: WelcomeConfig) => simpleParts(of(config).content);
  const updateParts = (guildId: string, changes: Partial<SimpleParts>) => changeWelcomeContent(guildId, kind, (content) => withSimpleParts(content, changes));

  return [
    {
      type: 'boolean',
      key: `${kind}Enabled`,
      category: kind,
      defaultValue: true,
      label: (t) => t(`welcome.settings.${kind}.enabled.label`),
      description: (t) => t(`welcome.settings.${kind}.enabled.description`),
      get: (config) => of(config).enabled,
      set: (guildId, enabled) => update(guildId, { enabled }),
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
      set: (guildId, channelId) => update(guildId, { channelId }),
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
      get: (config) => parts(config).text,
      set: (guildId, text, context) => updateParts(guildId, { text: text && context.guild ? namesToMentions(text, mentionTargets(context.guild)) : text }),
    },
    {
      type: 'text',
      key: `${kind}Thumbnail`,
      category: kind,
      maxLength: MAX_PICTURE_LENGTH,
      label: (t) => t('welcome.settings.thumbnail.label'),
      description: (t) => t('welcome.settings.thumbnail.description'),
      placeholder: (t) => t('welcome.settings.thumbnail.placeholder'),
      validate: (text, t) => (isImageInput(text) ? null : t('welcome.settings.image.invalid')),
      get: (config) => parts(config).thumbnail,
      set: (guildId, thumbnail) => updateParts(guildId, { thumbnail: thumbnail ? thumbnail.trim() : null }),
    },
    {
      type: 'text',
      key: `${kind}Image`,
      category: kind,
      maxLength: MAX_PICTURE_LENGTH,
      label: (t) => t('welcome.settings.image.label'),
      description: (t) => t('welcome.settings.image.description'),
      placeholder: (t) => t('welcome.settings.image.placeholder'),
      validate: (text, t) => (isImageInput(text) ? null : t('welcome.settings.image.invalid')),
      get: (config) => parts(config).image,
      set: (guildId, image) => updateParts(guildId, { image: image ? image.trim() : null }),
    },
    {
      type: 'choice',
      key: `${kind}Card`,
      category: kind,
      label: (t) => t('welcome.settings.card.label'),
      description: (t) => t('welcome.settings.card.description'),
      options: [
        { value: NO_CARD, label: (t) => t('welcome.settings.card.none') },
        ...CARD_PRESET_IDS.map((id) => ({ value: id, label: (t: Translate) => t(`welcome.settings.card.looks.${id}`) })),
      ],
      // A card made on the dashboard shows as one of its own, which picking a look replaces
      select: { placeholder: (t) => t('welcome.settings.card.custom') },
      get: (config) => {
        const { card } = parts(config);
        // Which words don't matter, only which parts the kind's looks have, so the default language does
        return card ? (presetOf(card, cardWords(kind, getTranslate(null))) ?? OWN_CARD) : NO_CARD;
      },
      set: (guildId, value, context) => {
        // Its words are in the server's language, like the default texts
        const preset = cardPresets(cardWords(kind, guildTranslate(context.guild))).find((each) => each.id === value);
        return updateParts(guildId, { card: preset?.card ?? null });
      },
    },
    {
      type: 'text',
      key: `${kind}Color`,
      category: kind,
      maxLength: 7,
      label: (t) => t('welcome.settings.color.label'),
      description: (t) => t('welcome.settings.color.description'),
      defaultText: () => formatColor(DEFAULT_WELCOME_COLORS[kind]),
      formatValue: (value) => inlineCode(value),
      validate: (text, t) => (parseColor(text) === null ? t('welcome.settings.color.invalid') : null),
      get: (config) => {
        const { color } = parts(config);
        return color === null ? null : formatColor(color);
      },
      set: (guildId, text) => updateParts(guildId, { color: text ? parseColor(text) : null }),
    },
    {
      type: 'boolean',
      key: `${kind}Bots`,
      category: kind,
      defaultValue: false,
      label: (t) => t(`welcome.settings.${kind}.bots.label`),
      description: (t) => t(`welcome.settings.${kind}.bots.description`),
      get: (config) => of(config).bots,
      set: (guildId, bots) => update(guildId, { bots }),
    },
  ];
}

/** The roles members and bots get when they join, on their own page. */
const joinRoleSettings: Setting<WelcomeConfig>[] = [
  {
    type: 'boolean',
    key: 'joinRolesEnabled',
    category: 'roles',
    defaultValue: true,
    label: (t) => t('welcome.settings.roles.enabled.label'),
    description: (t) => t('welcome.settings.roles.enabled.description'),
    get: (config) => config.joinRoles.enabled,
    set: (guildId, enabled) => updateJoinRoles(guildId, { enabled }),
  },
  {
    type: 'roles',
    key: 'joinMemberRoles',
    category: 'roles',
    max: DiscordLimits.selectOptions,
    assignable: true,
    label: (t) => t('welcome.settings.roles.members.label'),
    description: (t) => t('welcome.settings.roles.members.description'),
    get: (config) => config.joinRoles.memberRoleIds,
    set: (guildId, memberRoleIds) => updateJoinRoles(guildId, { memberRoleIds }),
  },
  {
    type: 'roles',
    key: 'joinBotRoles',
    category: 'roles',
    max: DiscordLimits.selectOptions,
    assignable: true,
    label: (t) => t('welcome.settings.roles.bots.label'),
    description: (t) => t('welcome.settings.roles.bots.description'),
    get: (config) => config.joinRoles.botRoleIds,
    set: (guildId, botRoleIds) => updateJoinRoles(guildId, { botRoleIds }),
  },
];

/** The message pages have a message to preview, placeholders to look up and the dashboard, the roles page members who were there before. */
function footerButtons(config: WelcomeConfig, t: Translate, page: string): ButtonBuilder[] {
  if (page === 'roles') {
    return [
      new ButtonBuilder()
        .setCustomId(WELCOME_CUSTOM_ID.giveRoles)
        .setLabel(t('welcome.giveRoles.button'))
        .setEmoji(buttonIcon('users'))
        .setStyle(ButtonStyle.Secondary),
    ];
  }
  return [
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
    // Where a card is designed, and everything else the panel has no settings for
    new ButtonBuilder().setURL(welcomePageUrl(config.welcome.guildId)).setLabel(t('welcome.settings.dashboard')).setStyle(ButtonStyle.Link),
  ];
}

export const welcomeSettings = createSettingsPanel<WelcomeConfig>({
  id: 'welcome',
  title: (t) => t('welcome.settings.title'),
  permissions: ['ManageGuild'],
  categories: [
    { id: 'welcome', label: (t) => t('welcome.settings.categories.welcome'), icon: 'user-plus' },
    { id: 'leave', label: (t) => t('welcome.settings.categories.leave'), icon: 'user-minus' },
    { id: 'roles', label: (t) => t('welcome.settings.categories.roles'), icon: 'tag' },
  ],
  // Made without channels, so there's always something to show and nothing is posted until one is picked
  load: getOrCreateWelcomeConfig,
  notConfigured: (t) => t('welcome.settings.title'),
  header: (config, _context, t) => (config.welcome.channelId || config.leave.channelId ? null : t('welcome.settings.noChannel')),
  tips: (t) => t('welcome.tips', { returnObjects: true }),
  footer: (config, t, page) => footerButtons(config, t, page),
  settings: [...WELCOME_KINDS.flatMap(kindSettings), ...joinRoleSettings],
});
