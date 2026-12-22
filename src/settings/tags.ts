import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  type Guild,
  inlineCode,
  SeparatorBuilder,
  SeparatorSpacingSize,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import { isUniqueViolation } from 'database/errors';
import { getFeatureSwitches } from 'database/features';
import { getTag, getTags, updateTag, type Tag } from 'database/tags';

import { formatNumber } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { buildSwitchSection, createSettingsPanel, SettingsRefusal, type SettingsPanel } from 'utility/settings';
import { tagPageUrl } from 'utility/site';
import { saveTag, TagError, type TagProblem } from 'utility/tagCommands';
import { asTagName, MAX_TAG_LENGTH, MAX_TAG_TEXT_LENGTH, MAX_TAGS, tagTextOf, withTagText } from 'utility/tags';
import { ThemeColors } from 'utility/theme';

/** Each tag has its own panel, with the tag's ID after this. */
export const TAG_PANEL_PREFIX = 'tag-';

/** Custom IDs of the buttons and the popup around the tag settings, followed by the tag's ID where they act on one. */
export const TAG_CONFIG_ID = {
  list: 'tagcfg:list',
  /** Turns all tags on or off at once. */
  toggle: 'tagcfg:toggle',
  /** Opens the popup for a new tag, which is sent with the other. */
  create: 'tagcfg:create',
  new: 'tagcfg:new',
  delete: 'tagcfg:delete:',
  confirmDelete: 'tagcfg:confirm-delete:',
  back: 'tagcfg:back:',
} as const;

const PROBLEM_TEXTS = {
  nameTaken: 'tags.settings.name.taken',
  commandTaken: 'tags.settings.hasCommand.taken',
  commandFailed: 'tags.settings.hasCommand.failed',
} as const satisfies Record<TagProblem, string>;

/** Change a tag and its command, refused with why when it can't be. */
async function change(guild: Guild | null, tagId: string, changes: { name?: string; hasCommand?: boolean }) {
  const tag = await getTag(tagId);
  if (!guild || !tag) return;
  try {
    await saveTag(guild, tag, changes);
  } catch (error) {
    const problem = error instanceof TagError ? error.problem : isUniqueViolation(error) ? 'nameTaken' : null;
    if (problem) throw new SettingsRefusal((t) => t(PROBLEM_TEXTS[problem]));
    throw error;
  }
}

/** The settings of a tag: its name, and its text while it's only a text. Changes are what /tag posts right away. */
export function getTagSettings(tagId: string): SettingsPanel {
  return createSettingsPanel<Tag>({
    id: `${TAG_PANEL_PREFIX}${tagId}`,
    history: { area: 'tags', item: (tag) => tag.name },
    title: (t) => t('tags.settings.title'),
    permissions: ['ManageGuild'],
    // The custom IDs carry the tag's ID, so make sure it's one of this server
    load: async (guildId) => {
      const tag = await getTag(tagId);
      return tag?.guildId === guildId ? tag : null;
    },
    notConfigured: (t) => t('tags.gone'),
    header: (tag, { guild }, t) => {
      const lines = [tag.commandId ? t('tags.settings.ownUsage', { tag: tag.name, id: tag.commandId }) : t('tags.settings.usage', { tag: tag.name })];
      if (guild && tagTextOf(tag.content) === null) lines.push(subtext(t('settings.madeInDashboard', { url: tagPageUrl(guild.id, tag.id) })));
      return lines.join('\n');
    },
    footer: (tag, t) => [
      new ButtonBuilder()
        .setCustomId(`${TAG_CONFIG_ID.delete}${tag.id}`)
        .setLabel(t('tags.settings.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(TAG_CONFIG_ID.list)
        .setLabel(t('tags.settings.back'))
        .setEmoji(buttonIcon('chevron-left'))
        .setStyle(ButtonStyle.Secondary),
    ],
    tips: (t) => t('tags.settings.tips', { returnObjects: true }),
    settings: [
      {
        type: 'text',
        key: 'name',
        maxLength: MAX_TAG_LENGTH,
        required: true,
        label: (t) => t('tags.settings.name.label'),
        description: (t) => t('tags.settings.name.description'),
        formatValue: (value) => inlineCode(value),
        validate: (text, t) => (asTagName(text) === null ? t('tags.settings.name.invalid') : null),
        get: (tag) => tag.name,
        set: async (_guildId, text, { guild }) => {
          const name = text && asTagName(text);
          if (name) await change(guild, tagId, { name });
        },
      },
      {
        type: 'boolean',
        key: 'hasCommand',
        defaultValue: false,
        label: (t) => t('tags.settings.hasCommand.label'),
        description: (t) => t('tags.settings.hasCommand.description'),
        get: (tag) => tag.commandId !== null,
        set: async (_guildId, hasCommand, { guild }) => change(guild, tagId, { hasCommand }),
      },
      {
        type: 'text',
        key: 'text',
        maxLength: MAX_TAG_TEXT_LENGTH,
        paragraph: true,
        required: true,
        label: (t) => t('tags.settings.text.label'),
        description: (t) => t('tags.settings.text.description'),
        // Once the dashboard made it more than a text, it's changed there, so nothing of it is lost
        hidden: (tag) => tagTextOf(tag.content) === null,
        get: (tag) => tagTextOf(tag.content),
        set: async (_guildId, text) => {
          const tag = await getTag(tagId);
          if (tag && text) await updateTag(tagId, { content: withTagText(tag.content, text) });
        },
      },
    ],
  });
}

/** The switch for all tags, the list of them, and a button to make another. Each is opened with /tag-config edit, as there can be more than a select holds. */
export async function renderTagList(guild: Guild, t: Translate): Promise<ResponsePayload> {
  const [tags, { tagsEnabled }] = await Promise.all([getTags(guild.id), getFeatureSwitches(guild.id)]);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [t('tags.list.title'), t('tags.list.count', { count: formatNumber(tags.length, t), max: formatNumber(MAX_TAGS, t) })].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(buildSwitchSection(t('tags.list.enabled.label'), t('tags.list.enabled.description'), tagsEnabled, TAG_CONFIG_ID.toggle, t))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        tags.length === 0 ? t('tags.list.none') : `${tags.map((tag) => inlineCode(tag.name)).join(' ')}\n${subtext(t('tags.list.open'))}`,
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(TAG_CONFIG_ID.create)
          .setLabel(t('tags.list.create'))
          .setEmoji(buttonIcon('plus'))
          .setStyle(ButtonStyle.Success)
          .setDisabled(tags.length >= MAX_TAGS),
      ),
    );
  return quietMessageOf(container);
}
