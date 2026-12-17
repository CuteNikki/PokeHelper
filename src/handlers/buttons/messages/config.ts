import type { ButtonInteraction } from 'discord.js';

import { Button } from 'classes/base/button';

import { getCustomMessages } from 'database/customMessages';

import { getCustomMessageSettings } from 'settings/customMessages';

import { buildQuestion } from 'utility/confirm';
import { getTranslate, type Translate } from 'utility/i18next';
import { findBlock, findBox, hasBotButtons, MAX_GALLERY_PICTURES, type MessageContent, movePart, removePart, replaceBox } from 'utility/messages/content';
import {
  BESIDE,
  CUSTOM_MESSAGE_CONFIG_ID as ID,
  loadEditorContext,
  pageOfBlock,
  renderBlock,
  renderBox,
  renderEditor,
  renderListOf,
  renderMessageList,
} from 'utility/messages/editor';
import { buildVersion, discardChanges, editDraft, postCustomMessage, postProblem, removeCustomMessage } from 'utility/messages/manage';
import { buildAddPicturesModal, buildButtonModal, buildCreateModal, buildPictureModal, buildTextModal, findCustomMessage } from 'utility/messages/modals';
import { createResponse, sendError, sendResponse, withNotice } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** The actions followed by what they act on, longest first. */
const ACTIONS = Object.values(ID)
  .filter((prefix) => prefix.endsWith(':') && prefix !== ID.prefix)
  .sort((a, b) => b.length - a.length);
/** The buttons that open a popup, which has to be the first answer, so they're handled before anything else. */
const MODAL_ACTIONS = [ID.editBlock, ID.editItem, ID.addPictures];

/** Open the popup of a block, a picture or a button, or of adding pictures. A quick lookup, as the popup has to come within 3 seconds. */
async function showEditModal(interaction: ButtonInteraction<'cached'>, action: string, parts: string[], t: Translate) {
  const [messageId, blockId, itemId] = parts;
  const message = messageId ? await findCustomMessage(interaction.guildId, messageId) : null;
  const block = message && blockId ? findBlock(message.draft, blockId)?.block : undefined;
  if (!message || !block) return sendError(interaction, t('customMessages.outdated'));

  if (action === ID.editBlock && block.type === 'text') return interaction.showModal(buildTextModal(message, block.id, block.text, interaction.guild, t));
  if (action === ID.addPictures && block.type === 'pictures') {
    return interaction.showModal(buildAddPicturesModal(message, block.id, Math.max(1, MAX_GALLERY_PICTURES - block.pictures.length), t));
  }
  if (action !== ID.editItem || !itemId) return sendError(interaction, t('customMessages.outdated'));

  const accessory = block.type === 'text' && itemId === BESIDE ? block.accessory : null;
  const picture = accessory?.type === 'picture' ? accessory.picture : block.type === 'pictures' ? block.pictures.find((item) => item.id === itemId) : undefined;
  if (picture) return interaction.showModal(buildPictureModal(message, block.id, itemId, picture, t));

  const button = accessory?.type === 'button' ? accessory.button : block.type === 'buttons' ? block.buttons.find((item) => item.id === itemId) : undefined;
  if (!button) return sendError(interaction, t('customMessages.outdated'));
  const others = button.action.type === 'message' ? await getCustomMessages(interaction.guildId) : [];
  const modal = buildButtonModal(button.action.type, message, others, block.id, itemId, button, t);
  return modal ? interaction.showModal(modal) : sendError(interaction, t('customMessages.button.noOtherMessages'));
}

/**
 * A change to a block or box that shows its page again, like moving it or turning its line on.
 * @param change The draft changed, or null if it can't be, like moving the first block up.
 */
async function changePart(
  interaction: ButtonInteraction<'cached'>,
  messageId: string,
  partId: string,
  change: (draft: MessageContent) => MessageContent | null,
  t: Translate,
) {
  const outcome = await editDraft(interaction.guildId, messageId, (draft) => change(draft) ?? { error: t('customMessages.outdated') }, t);
  if ('error' in outcome) return sendError(interaction, outcome.error);
  const { draft } = outcome.message;
  const block = findBlock(draft, partId)?.block;
  const box = findBox(draft, partId);
  const context = await loadEditorContext(interaction.guild);
  if (block) return interaction.editReply(renderBlock(outcome.message, block, context, t));
  return interaction.editReply(box ? renderBox(outcome.message, box, context, t) : renderEditor(outcome.message, context, t));
}

/** The buttons of the message editor. Everything they need is in their custom ID, so they never stop working. */
export default new Button({
  customId: ID.prefix,
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const { customId, guild } = interaction;

    // A popup has to be the first answer
    if (customId === ID.create) return interaction.showModal(buildCreateModal(t));
    const modalAction = MODAL_ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (modalAction) return showEditModal(interaction, modalAction, customId.slice(modalAction.length).split(':'), t);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();

    if (customId.startsWith(ID.list)) return interaction.editReply(await renderMessageList(guild, t, Number(customId.slice(ID.list.length).split(':')[0])));

    // The longest that fits, so one action's name starting like another's can't be mistaken for it
    const action = ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (!action) return sendError(interaction, t('system.outdated'));
    const [messageId, second, third] = customId.slice(action.length).split(':');
    const message = messageId ? await findCustomMessage(guild.id, messageId) : null;
    if (!message) return interaction.editReply(createResponse(t('customMessages.notFound'), 'error'));
    const blockId = second ?? '';

    switch (action) {
      case ID.open:
        return interaction.editReply(renderEditor(message, await loadEditorContext(guild), t, Number(second) || 0));

      case ID.block: {
        const block = findBlock(message.draft, blockId)?.block;
        const context = await loadEditorContext(guild);
        if (!block) return interaction.editReply(renderEditor(message, context, t));
        return interaction.editReply(renderBlock(message, block, context, t, Number(third) || 0));
      }

      case ID.box: {
        const box = findBox(message.draft, blockId);
        const context = await loadEditorContext(guild);
        if (!box) return interaction.editReply(renderEditor(message, context, t));
        return interaction.editReply(renderBox(message, box, context, t, Number(third) || 0));
      }

      case ID.boxSpoiler:
        return changePart(
          interaction,
          message.id,
          blockId,
          (draft) => (findBox(draft, blockId) ? replaceBox(draft, blockId, (box) => ({ ...box, spoiler: !box.spoiler })) : null),
          t,
        );

      case ID.moveUp:
      case ID.moveDown:
        return changePart(interaction, message.id, blockId, (draft) => movePart(draft, blockId, action === ID.moveUp ? -1 : 1), t);

      case ID.line:
      case ID.spacing:
        return changePart(
          interaction,
          message.id,
          blockId,
          (draft) => {
            const block = findBlock(draft, blockId)?.block;
            if (block?.type !== 'divider') return null;
            if (action === ID.line) block.line = !block.line;
            else block.spacing = block.spacing === 'small' ? 'large' : 'small';
            return draft;
          },
          t,
        );

      case ID.removeBlock: {
        // Shown in the list it was in, where the next one moved up
        const box = findBlock(message.draft, blockId)?.box ?? null;
        const page = pageOfBlock(message, blockId);
        const outcome = await editDraft(guild.id, message.id, (draft) => removePart(draft, blockId), t);
        if ('error' in outcome) return sendError(interaction, outcome.error);
        return interaction.editReply(renderListOf(outcome.message, blockId, await loadEditorContext(guild), t, box?.id ?? null, page));
      }

      case ID.post: {
        const outcome = await postCustomMessage(guild, message.id, interaction.member, t);
        if ('error' in outcome) return sendError(interaction, outcome.error);
        const notice = outcome.message.channelId ? t('customMessages.post.posted') : t('customMessages.post.published');
        return interaction.editReply(withNotice(notice, 'success', renderEditor(outcome.message, await loadEditorContext(guild), t)));
      }

      case ID.preview: {
        // Discord refuses a message that shows nothing or is too long, like a copy of a long embed. A picture that's gone is only left out
        const problem = await postProblem(guild.id, message.draft);
        if (problem && problem !== 'missingFiles') return sendError(interaction, t(`customMessages.problems.${problem}`));
        // Only for whoever pressed it, with buttons that do what the draft says
        return sendResponse(interaction, await buildVersion(guild, message, message.draft, true), { ephemeral: true });
      }

      case ID.discard: {
        const outcome = await discardChanges(guild.id, message.id, t);
        if ('error' in outcome) return sendError(interaction, outcome.error);
        return interaction.editReply(withNotice(t('customMessages.discarded'), 'success', renderEditor(outcome.message, await loadEditorContext(guild), t)));
      }

      case ID.settings:
        return interaction.editReply(await getCustomMessageSettings(message.id).render(settingsContext(interaction), t));

      case ID.delete: {
        const { id, name, messageId: postId, published } = message;
        const ids = { confirm: `${ID.confirmDelete}${id}`, cancel: `${ID.settings}${id}` };
        if (!postId) {
          return interaction.editReply(
            buildQuestion(
              { question: t('customMessages.deleteQuestion', { name }), confirm: t('customMessages.deleteConfirm'), cancel: t('customMessages.keep') },
              ids,
            ),
          );
        }
        const question = published && hasBotButtons(published) ? 'customMessages.deletePosted.questionButtons' : 'customMessages.deletePosted.question';
        return interaction.editReply(
          buildQuestion(
            { question: t(question, { name }), confirm: t('customMessages.deletePosted.withPost'), cancel: t('customMessages.deletePosted.cancel') },
            ids,
            { id: `${ID.confirmDeleteKeepPost}${id}`, label: t('customMessages.deletePosted.keepPost') },
          ),
        );
      }

      case ID.confirmDelete:
      case ID.confirmDeleteKeepPost: {
        const keepPost = action === ID.confirmDeleteKeepPost;
        await removeCustomMessage(guild, message.id, keepPost);
        const notice = t(keepPost ? 'customMessages.deletePosted.kept' : 'customMessages.deleted', { name: message.name });
        return interaction.editReply(withNotice(notice, 'success', await renderMessageList(guild, t)));
      }
    }
    return sendError(interaction, t('system.outdated'));
  },
});
