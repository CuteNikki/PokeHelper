import type { AnySelectMenuInteraction } from 'discord.js';

import { SelectMenu } from 'classes/base/select';

import { getCustomMessages } from 'database/customMessages';

import { getTranslate, type Translate } from 'utility/i18next';
import { BUTTON_ACTION_TYPES, findBlock, findBox, MAX_GALLERY_PICTURES, newId, placePart, type ButtonActionType } from 'utility/messages/content';
import {
  BESIDE,
  BESIDE_NOTHING,
  BESIDE_PICTURE,
  CUSTOM_MESSAGE_CONFIG_ID as ID,
  loadEditorContext,
  NEW,
  newIn,
  OUTSIDE,
  renderBlock,
  renderEditor,
  renderListOf,
} from 'utility/messages/editor';
import { editDraft } from 'utility/messages/manage';
import { buildAddPicturesModal, buildButtonModal, buildPictureModal, buildTextModal, findCustomMessage } from 'utility/messages/modals';
import { sendError } from 'utility/response';

const BUTTON_VALUE = 'button-';
/** The selects followed by what they act on, longest first. */
const ACTIONS = [ID.addBlock, ID.beside, ID.addButton, ID.removeItem, ID.place].sort((a, b) => b.length - a.length);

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
 * The selects of the message editor: adding a block or box, what's beside a text, adding a button, taking a picture or button out, and
 * which box a block is in.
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
    const [messageId, target = ''] = action ? interaction.customId.slice(action.length).split(':') : [];
    const value = interaction.values[0];
    const message = messageId ? await findCustomMessage(interaction.guildId, messageId) : null;
    if (!action || !message || !value) return sendError(interaction, t('customMessages.outdated'));
    const type = buttonType(value);
    const others = type === 'message' ? await getCustomMessages(interaction.guildId) : [];

    if (action === ID.addBlock) {
      // Into a box, or the message itself for none
      const boxId = target || null;
      if (boxId && !findBox(message.draft, boxId)) return sendError(interaction, t('customMessages.outdated'));
      const into = newIn(boxId);
      if (value === 'text') return interaction.showModal(buildTextModal(message, into, null, interaction.guild, t));
      if (value === 'pictures') return interaction.showModal(buildAddPicturesModal(message, into, MAX_GALLERY_PICTURES, t));
      if (type) return showButtonModal(interaction, type, [type, message, others, into, NEW, null, t], t);
      if (value !== 'divider' && !(value === 'box' && !boxId)) return sendError(interaction, t('customMessages.outdated'));

      await interaction.deferUpdate();
      const id = newId();
      const outcome = await editDraft(
        interaction.guildId,
        message.id,
        (draft) =>
          placePart(
            draft,
            value === 'box' ? { id, type: 'box', color: null, spoiler: false, blocks: [] } : { id, type: 'divider', line: true, spacing: 'small' },
            boxId,
          ),
        t,
      );
      if ('error' in outcome) return sendError(interaction, outcome.error);
      return interaction.editReply(renderListOf(outcome.message, id, await loadEditorContext(interaction.guild), t));
    }

    const block = findBlock(message.draft, target)?.block ?? null;
    if (!block) return sendError(interaction, t('customMessages.outdated'));

    if (action === ID.place) {
      await interaction.deferUpdate();
      const boxId = value === OUTSIDE ? null : value;
      const outcome = await editDraft(
        interaction.guildId,
        message.id,
        (draft) => {
          const current = findBlock(draft, block.id);
          if (!current || (boxId && !findBox(draft, boxId))) return { error: t('customMessages.outdated') };
          // Choosing where it already is leaves it there
          return (current.box?.id ?? null) === boxId ? draft : placePart(draft, current.block, boxId);
        },
        t,
      );
      if ('error' in outcome) return sendError(interaction, outcome.error);
      const moved = findBlock(outcome.message.draft, block.id)?.block;
      const context = await loadEditorContext(interaction.guild);
      return interaction.editReply(moved ? renderBlock(outcome.message, moved, context, t) : renderEditor(outcome.message, context, t));
    }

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
        const current = findBlock(draft, block.id)?.block;
        if (action === ID.beside && current?.type === 'text') current.accessory = null;
        else if (action === ID.removeItem && current?.type === 'pictures') current.pictures = current.pictures.filter((picture) => picture.id !== value);
        else if (action === ID.removeItem && current?.type === 'buttons') current.buttons = current.buttons.filter((button) => button.id !== value);
        else return { error: t('customMessages.outdated') };
        return draft;
      },
      t,
    );
    if ('error' in outcome) return sendError(interaction, outcome.error);
    const updated = findBlock(outcome.message.draft, block.id)?.block;
    const context = await loadEditorContext(interaction.guild);
    return interaction.editReply(updated ? renderBlock(outcome.message, updated, context, t) : renderEditor(outcome.message, context, t));
  },
});
