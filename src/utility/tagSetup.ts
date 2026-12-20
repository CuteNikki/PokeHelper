import {
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  type ModalSubmitInteraction,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';

import { isUniqueViolation } from 'database/errors';
import { ensureGuild } from 'database/guild';
import { countTags, createTag } from 'database/tags';

import { getTagSettings, TAG_CONFIG_ID } from 'settings/tags';

import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import { sendError } from 'utility/response';
import { settingsContext } from 'utility/settings';
import { asTagName, MAX_TAG_LENGTH, MAX_TAG_TEXT_LENGTH, MAX_TAGS, textContent } from 'utility/tags';

const NAME_INPUT_ID = 'name';
const TEXT_INPUT_ID = 'text';

/** Ask for the name and text of a new tag, from /tag-config create or the button under the list. */
export async function askForNewTag(interaction: ButtonInteraction<'cached'> | ChatInputCommandInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  const field = (id: string, label: string, style: TextInputStyle, maxLength: number, placeholder: string) =>
    new LabelBuilder()
      .setLabel(label.slice(0, DiscordLimits.modalLabelLength))
      .setTextInputComponent(new TextInputBuilder().setCustomId(id).setStyle(style).setMaxLength(maxLength).setPlaceholder(placeholder).setRequired(true));
  return interaction.showModal(
    new ModalBuilder()
      .setCustomId(TAG_CONFIG_ID.new)
      .setTitle(t('tags.create.title').slice(0, DiscordLimits.modalTitleLength))
      .addLabelComponents(
        field(NAME_INPUT_ID, t('tags.settings.name.label'), TextInputStyle.Short, MAX_TAG_LENGTH, t('tags.create.namePlaceholder')),
        field(TEXT_INPUT_ID, t('tags.settings.text.label'), TextInputStyle.Paragraph, MAX_TAG_TEXT_LENGTH, t('tags.create.textPlaceholder')),
      ),
  );
}

/** Make the tag from the popup and show its settings, in place of the list when it came from there. */
export async function handleNewTagModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  if (!interaction.memberPermissions.has('ManageGuild')) {
    return sendError(interaction, t('system.modal.permissions', { permissions: t('permission.ManageGuild') }));
  }

  const name = asTagName(interaction.fields.getTextInputValue(NAME_INPUT_ID));
  if (!name) return sendError(interaction, t('tags.settings.name.invalid'));
  const text = interaction.fields.getTextInputValue(TEXT_INPUT_ID).trim();
  if (!text) return sendError(interaction, t('tags.create.noText'));
  // Checked again, as another admin may have added one while the popup was open
  if ((await countTags(interaction.guildId)) >= MAX_TAGS) return sendError(interaction, t('tags.create.full', { max: formatNumber(MAX_TAGS, t) }));

  if (interaction.isFromMessage()) await interaction.deferUpdate();
  else await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  try {
    await ensureGuild(interaction.guildId);
    const tag = await createTag(interaction.guildId, name, textContent(text));
    return interaction.editReply(await getTagSettings(tag.id).render(settingsContext(interaction), t));
  } catch (error) {
    if (isUniqueViolation(error)) return sendError(interaction, t('tags.settings.name.taken'));
    throw error;
  }
}
