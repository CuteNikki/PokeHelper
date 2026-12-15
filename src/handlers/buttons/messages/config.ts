import type { ButtonInteraction } from 'discord.js';

import { Button } from 'classes/base/button';

import { getCustomMessages } from 'database/customMessages';

import { getCustomMessageSettings } from 'settings/customMessages';

import { buildQuestion } from 'utility/confirm';
import { getTranslate, type Translate } from 'utility/i18next';
import { MAX_GALLERY_PICTURES, type MessageContent } from 'utility/messages/content';
import { BESIDE, CUSTOM_MESSAGE_CONFIG_ID as ID, loadEditorContext, pageOfBlock, renderBlock, renderEditor, renderMessageList } from 'utility/messages/editor';
import { buildVersion, deleteCustomMessageAndPost, discardChanges, editDraft, postCustomMessage, postProblem } from 'utility/messages/manage';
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
  const block = message?.draft.blocks.find((candidate) => candidate.id === blockId);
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

/** A change to a block that shows its page again, like moving it or turning its line on. */
async function changeBlock(
  interaction: ButtonInteraction<'cached'>,
  messageId: string,
  blockId: string,
  change: (draft: MessageContent) => boolean,
  t: Translate,
) {
  const outcome = await editDraft(interaction.guildId, messageId, (draft) => (change(draft) ? draft : { error: t('customMessages.outdated') }), t);
  if ('error' in outcome) return sendError(interaction, outcome.error);
  const block = outcome.message.draft.blocks.find((candidate) => candidate.id === blockId);
  const context = await loadEditorContext(interaction.guild);
  return interaction.editReply(block ? renderBlock(outcome.message, block, context, t) : renderEditor(outcome.message, context, t));
}

/** Move a block one place up or down, swapping it with its neighbour. */
function move(draft: MessageContent, blockId: string, by: -1 | 1): boolean {
  const index = draft.blocks.findIndex((block) => block.id === blockId);
  const other = index + by;
  if (index < 0 || other < 0 || other >= draft.blocks.length) return false;
  [draft.blocks[index], draft.blocks[other]] = [draft.blocks[other]!, draft.blocks[index]!];
  return true;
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
        const block = message.draft.blocks.find((candidate) => candidate.id === blockId);
        const context = await loadEditorContext(guild);
        if (!block) return interaction.editReply(renderEditor(message, context, t));
        return interaction.editReply(renderBlock(message, block, context, t, Number(third) || 0));
      }

      case ID.moveUp:
      case ID.moveDown:
        return changeBlock(interaction, message.id, blockId, (draft) => move(draft, blockId, action === ID.moveUp ? -1 : 1), t);

      case ID.line:
      case ID.spacing:
        return changeBlock(
          interaction,
          message.id,
          blockId,
          (draft) => {
            const block = draft.blocks.find((candidate) => candidate.id === blockId);
            if (block?.type !== 'divider') return false;
            if (action === ID.line) block.line = !block.line;
            else block.spacing = block.spacing === 'small' ? 'large' : 'small';
            return true;
          },
          t,
        );

      case ID.removeBlock: {
        const page = pageOfBlock(message, blockId);
        const outcome = await editDraft(guild.id, message.id, (draft) => ({ ...draft, blocks: draft.blocks.filter((block) => block.id !== blockId) }), t);
        if ('error' in outcome) return sendError(interaction, outcome.error);
        return interaction.editReply(renderEditor(outcome.message, await loadEditorContext(guild), t, page));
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
        return sendResponse(interaction, await buildVersion(message, message.draft, true), { ephemeral: true });
      }

      case ID.discard: {
        const outcome = await discardChanges(guild.id, message.id, t);
        if ('error' in outcome) return sendError(interaction, outcome.error);
        return interaction.editReply(withNotice(t('customMessages.discarded'), 'success', renderEditor(outcome.message, await loadEditorContext(guild), t)));
      }

      case ID.settings:
        return interaction.editReply(await getCustomMessageSettings(message.id).render(settingsContext(interaction), t));

      case ID.delete:
        return interaction.editReply(
          buildQuestion(
            {
              question: t(message.messageId ? 'customMessages.deleteQuestionPosted' : 'customMessages.deleteQuestion', { name: message.name }),
              confirm: t('customMessages.deleteConfirm'),
              cancel: t('customMessages.keep'),
            },
            { confirm: `${ID.confirmDelete}${message.id}`, cancel: `${ID.settings}${message.id}` },
          ),
        );

      case ID.confirmDelete:
        await deleteCustomMessageAndPost(guild, message.id);
        return interaction.editReply(withNotice(t('customMessages.deleted', { name: message.name }), 'success', await renderMessageList(guild, t)));
    }
    return sendError(interaction, t('system.outdated'));
  },
});
