import type { AnySelectMenuInteraction } from 'discord.js';

import { SelectMenu } from 'classes/base/select';

import { getCustomMessages } from 'database/customMessages';

import { getTranslate, type Translate } from 'utility/i18next';
import { BUTTON_ACTION_TYPES, MAX_GALLERY_PICTURES, newId, type ButtonActionType } from 'utility/messages/content';
import {
  BESIDE,
  BESIDE_NOTHING,
  BESIDE_PICTURE,
  CUSTOM_MESSAGE_CONFIG_ID as ID,
  lastPage,
  loadEditorContext,
  NEW,
  renderBlock,
  renderEditor,
} from 'utility/messages/editor';
import { editDraft } from 'utility/messages/manage';
import { buildAddPicturesModal, buildButtonModal, buildPictureModal, buildTextModal, findCustomMessage } from 'utility/messages/modals';
import { sendError } from 'utility/response';

const BUTTON_VALUE = 'button-';
/** The selects followed by what they act on, longest first. */
const ACTIONS = [ID.addBlock, ID.beside, ID.addButton, ID.removeItem].sort((a, b) => b.length - a.length);

/** The type of button a select's value stands for, like `button-link`, or null if it's not a button. */
function buttonType(value: string): ButtonActionType | null {
  const type = value.startsWith(BUTTON_VALUE) ? value.slice(BUTTON_VALUE.length) : value;
  return BUTTON_ACTION_TYPES.includes(type as ButtonActionType) ? (type as ButtonActionType) : null;
}

/** Show the popup of a new button. One for a button that shows a message needs another message to show. */
async function showButtonModal(
  interaction: AnySelectMenuInteraction<'cached'>,
  type: ButtonActionType,
  parts: Parameters<typeof buildButtonModal>,
  t: Translate,
) {
  const modal = buildButtonModal(...parts);
  if (!modal) return sendError(interaction, t('customMessages.button.noOtherMessages'));
  return interaction.showModal(modal);
}

/**
 * The selects of the message editor: adding a block, what's beside a text, adding a button, and taking a picture or button out.
 * Most open a popup, which has to be the first answer, so only a quick lookup comes before.
 */
export default new SelectMenu({
  customId: ID.prefix,
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild() || !interaction.isStringSelectMenu()) return;
    const t = getTranslate(interaction.locale);
    const action = ACTIONS.find((prefix) => interaction.customId.startsWith(prefix));
    const [messageId, blockId] = action ? interaction.customId.slice(action.length).split(':') : [];
    const value = interaction.values[0];
    const message = messageId ? await findCustomMessage(interaction.guildId, messageId) : null;
    if (!action || !message || !value) return sendError(interaction, t('customMessages.outdated'));
    const block = message.draft.blocks.find((candidate) => candidate.id === blockId) ?? null;
    const type = buttonType(value);
    const others = type === 'message' ? await getCustomMessages(interaction.guildId) : [];

    if (action === ID.addBlock) {
      if (value === 'text') return interaction.showModal(buildTextModal(message, NEW, null, interaction.guild, t));
      if (value === 'pictures') return interaction.showModal(buildAddPicturesModal(message, NEW, MAX_GALLERY_PICTURES, t));
      if (type) return showButtonModal(interaction, type, [type, message, others, NEW, NEW, null, t], t);
      if (value !== 'divider') return sendError(interaction, t('customMessages.outdated'));

      await interaction.deferUpdate();
      const outcome = await editDraft(
        interaction.guildId,
        message.id,
        (draft) => ({ ...draft, blocks: [...draft.blocks, { id: newId(), type: 'divider', line: true, spacing: 'small' }] }),
        t,
      );
      if ('error' in outcome) return sendError(interaction, outcome.error);
      return interaction.editReply(renderEditor(outcome.message, await loadEditorContext(interaction.guild), t, lastPage(outcome.message)));
    }

    if (!block) return sendError(interaction, t('customMessages.outdated'));

    if (action === ID.beside && block.type === 'text') {
      const accessory = block.accessory;
      if (value === BESIDE_PICTURE)
        return interaction.showModal(buildPictureModal(message, block.id, BESIDE, accessory?.type === 'picture' ? accessory.picture : null, t));
      // A button keeps its label and emoji when what it does changes
      if (type)
        return showButtonModal(interaction, type, [type, message, others, block.id, BESIDE, accessory?.type === 'button' ? accessory.button : null, t], t);
      if (value !== BESIDE_NOTHING) return sendError(interaction, t('customMessages.outdated'));
    }
    if (action === ID.addButton && block.type === 'buttons' && type)
      return showButtonModal(interaction, type, [type, message, others, block.id, NEW, null, t], t);

    // Taking something out, which needs no popup
    await interaction.deferUpdate();
    const outcome = await editDraft(
      interaction.guildId,
      message.id,
      (draft) => {
        const current = draft.blocks.find((candidate) => candidate.id === block.id);
        if (action === ID.beside && current?.type === 'text') current.accessory = null;
        else if (action === ID.removeItem && current?.type === 'pictures') current.pictures = current.pictures.filter((picture) => picture.id !== value);
        else if (action === ID.removeItem && current?.type === 'buttons') current.buttons = current.buttons.filter((button) => button.id !== value);
        else return { error: t('customMessages.outdated') };
        return draft;
      },
      t,
    );
    if ('error' in outcome) return sendError(interaction, outcome.error);
    const updated = outcome.message.draft.blocks.find((candidate) => candidate.id === block.id);
    const context = await loadEditorContext(interaction.guild);
    return interaction.editReply(updated ? renderBlock(outcome.message, updated, context, t) : renderEditor(outcome.message, context, t));
  },
});
