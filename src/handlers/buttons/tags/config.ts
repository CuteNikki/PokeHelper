import { Button } from 'classes/base/button';

import { deleteUnusedFiles } from 'database/customMessages';
import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { getTag } from 'database/tags';

import { getTagSettings, renderTagList, TAG_CONFIG_ID } from 'settings/tags';

import { buildQuestion } from 'utility/confirm';
import { diffSettings, recordChange } from 'utility/history';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendError, withNotice } from 'utility/response';
import { settingsContext } from 'utility/settings';
import { removeTagHere } from 'utility/tagCommands';
import { askForNewTag } from 'utility/tagSetup';

/** The buttons that act on one tag, followed by its ID. */
const TAG_ACTIONS = [TAG_CONFIG_ID.delete, TAG_CONFIG_ID.confirmDelete, TAG_CONFIG_ID.back];

/** The buttons around the tag settings. Everything they need, also to confirm deleting, is in their custom ID, so they never stop working. */
export default new Button({
  customId: 'tagcfg:',
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const { customId, guild } = interaction;

    // A popup has to be the first answer, so it's checked before anything is loaded
    if (customId === TAG_CONFIG_ID.create) return askForNewTag(interaction);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    if (customId === TAG_CONFIG_ID.list) return interaction.editReply(await renderTagList(guild, t));
    if (customId === TAG_CONFIG_ID.toggle) {
      const { tagsEnabled } = await getFeatureSwitches(guild.id);
      await setFeatureSwitch(guild.id, 'tagsEnabled', !tagsEnabled);
      recordChange({ guildId: guild.id, area: 'tags', action: 'changed', fields: diffSettings(guild, { enabled: tagsEnabled }, { enabled: !tagsEnabled }) });
      return interaction.editReply(await renderTagList(guild, t));
    }

    const action = TAG_ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (!action) return sendError(interaction, t('system.outdated'));
    const tag = await getTag(customId.slice(action.length));
    if (tag?.guildId !== guild.id) return interaction.editReply(createResponse(t('tags.gone'), 'error'));

    switch (action) {
      case TAG_CONFIG_ID.delete:
        return interaction.editReply(
          buildQuestion(
            { question: t('tags.settings.deleteQuestion', { tag: tag.name }), confirm: t('tags.settings.deleteConfirm'), cancel: t('tags.settings.keep') },
            { confirm: `${TAG_CONFIG_ID.confirmDelete}${tag.id}`, cancel: `${TAG_CONFIG_ID.back}${tag.id}` },
          ),
        );
      case TAG_CONFIG_ID.confirmDelete:
        await removeTagHere(guild, tag);
        await deleteUnusedFiles(guild.id);
        return interaction.editReply(withNotice(t('tags.settings.deleted', { tag: tag.name }), 'success', await renderTagList(guild, t)));
      case TAG_CONFIG_ID.back:
        return interaction.editReply(await getTagSettings(tag.id).render(settingsContext(interaction), t));
    }
  },
});
