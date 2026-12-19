import { ButtonBuilder, ButtonStyle, inlineCode } from 'discord.js';

import { getCustomMessage, updateCustomMessage, type CustomMessage } from 'database/customMessages';

import { buttonIcon } from 'utility/emojis';
import { CUSTOM_MESSAGE_CONFIG_ID } from 'utility/messages/editor';
import { boxesOf, MAX_NAME_LENGTH } from 'utility/messages/content';
import { CUSTOM_MESSAGE_CHANNEL_PERMISSIONS, moveCustomMessage, moveRefusal, setDraftColor } from 'utility/messages/manage';
import { createSettingsPanel, POST_CHANNEL_TYPES, type SettingsPanel } from 'utility/settings';

import { formatColor, parseColor } from 'settings/welcome';

/** Each message has its own panel, with the message's ID after this. */
export const CUSTOM_MESSAGE_PANEL_PREFIX = 'cmsg-';

/** The settings of a message besides its blocks: its name, where it's posted, and its color. */
export function getCustomMessageSettings(messageId: string): SettingsPanel {
  return createSettingsPanel<CustomMessage>({
    id: `${CUSTOM_MESSAGE_PANEL_PREFIX}${messageId}`,
    history: { area: 'messages', item: (message) => message.name },
    title: (t) => t('customMessages.settings.title'),
    permissions: ['ManageGuild'],
    // The custom IDs carry the message's ID, so make sure it's one of this server
    load: async (guildId) => {
      const message = await getCustomMessage(messageId);
      return message?.guildId === guildId ? message : null;
    },
    notConfigured: (t) => t('customMessages.notFound'),
    // Deleting is here rather than in the editor, as it's rare and the editor's buttons fit in one row that way
    footer: (message, t) => [
      new ButtonBuilder()
        .setCustomId(`${CUSTOM_MESSAGE_CONFIG_ID.delete}${message.id}`)
        .setLabel(t('customMessages.settings.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`${CUSTOM_MESSAGE_CONFIG_ID.open}${message.id}:0`)
        .setLabel(t('customMessages.settings.back'))
        .setEmoji(buttonIcon('chevron-left'))
        .setStyle(ButtonStyle.Secondary),
    ],
    tips: (t) => t('customMessages.settings.tips', { returnObjects: true }),
    settings: [
      {
        type: 'text',
        key: 'name',
        maxLength: MAX_NAME_LENGTH,
        required: true,
        label: (t) => t('customMessages.settings.name.label'),
        description: (t) => t('customMessages.settings.name.description'),
        get: (message) => message.name,
        set: async (_guildId, name) => {
          if (name) await updateCustomMessage(messageId, { name });
        },
      },
      {
        type: 'channel',
        key: 'channel',
        channelTypes: POST_CHANNEL_TYPES,
        botPermissions: CUSTOM_MESSAGE_CHANNEL_PERMISSIONS,
        label: (t) => t('customMessages.settings.channel.label'),
        description: (t) => t('customMessages.settings.channel.description'),
        // A posted message moves right away, so the bot needs what its posted version needs there, like attaching its uploads
        refusal: (channelId, t, guild) => moveRefusal(guild, messageId, channelId, t),
        get: (message) => message.channelId,
        set: async (_guildId, channelId, { guild }) => {
          if (guild) await moveCustomMessage(guild, messageId, channelId);
        },
      },
      {
        type: 'text',
        key: 'color',
        maxLength: 7,
        label: (t) => t('customMessages.settings.color.label'),
        description: (t) => t('customMessages.settings.color.description'),
        placeholder: () => '#3B4CCA',
        formatValue: (value) => inlineCode(value),
        validate: (text, t) => (parseColor(text) === null ? t('welcome.settings.color.invalid') : null),
        // The first box's, which is what all of them have unless the dashboard gave them their own
        get: (message) => {
          const color = boxesOf(message.draft)[0]?.color ?? null;
          return color === null ? null : formatColor(color);
        },
        set: (guildId, text) => setDraftColor(guildId, messageId, text ? parseColor(text) : null),
      },
    ],
  });
}
