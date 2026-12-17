import {
  type ChatInputCommandInteraction,
  ChannelSelectMenuBuilder,
  ChannelType,
  CheckboxBuilder,
  FileUploadBuilder,
  type Guild,
  LabelBuilder,
  type Message,
  MessageFlags,
  ModalBuilder,
  type ModalSubmitInteraction,
  RadioGroupBuilder,
  RadioGroupOptionBuilder,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  channelMention,
} from 'discord.js';

import { countCustomMessages, createCustomMessage, getCustomMessage, getCustomMessages, type CustomMessage } from 'database/customMessages';

import { formatPermissions, parseMessageLink } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import { getTranslate, type Translate } from 'utility/i18next';
import {
  BESIDE,
  loadEditorContext,
  NEW,
  parseNew,
  picturePage,
  renderBlock,
  renderEditor,
  renderListOf,
  CUSTOM_MESSAGE_CONFIG_ID,
} from 'utility/messages/editor';
import {
  BUTTON_COLORS,
  findBlock,
  isButtonLink,
  MAX_CUSTOM_MESSAGES,
  MAX_GALLERY_PICTURES,
  MAX_LINK_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PICTURE_DESCRIPTION_LENGTH,
  newId,
  placePart,
  ROLE_MODES,
  type Block,
  type ButtonAction,
  type ButtonActionType,
  type ButtonColor,
  type MessageButton,
  type MessageContent,
  type Picture,
  type RoleMode,
} from 'utility/messages/content';
import { convertMessage, suggestName } from 'utility/messages/convert';
import { copyContent, copyNotice, messageSource, type CopyTarget } from 'utility/messages/copy';
import { createFilledMessage, CUSTOM_MESSAGE_CHANNEL_PERMISSIONS, editDraft, storeUploads } from 'utility/messages/manage';
import { sendError, withNotice } from 'utility/response';
import { missingBotPermissions, roleRefusal } from 'utility/settings';
import { isHttpsLink } from 'utility/welcome/placeholders';
import { serverEmojis } from 'utility/emojis';
import { mentionsToNames, mentionTargets, namesToMentions } from 'utility/welcome/mentions';

const MODAL = CUSTOM_MESSAGE_CONFIG_ID.modal;
/** The popups: creating a message, copying one, a text, a picture, adding pictures, and a button, each followed by what it's for. */
const KIND = { create: 'new', copy: 'copy', text: 'text', picture: 'pic', pictures: 'pics', button: 'btn' } as const;
const FIELD = {
  name: 'name',
  channel: 'channel',
  text: 'text',
  upload: 'upload',
  link: 'link',
  links: 'links',
  description: 'description',
  spoiler: 'spoiler',
  label: 'label',
  emoji: 'emoji',
  target: 'target',
  role: 'role',
  mode: 'mode',
  color: 'color',
} as const;
const CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement] as const;

const label = (text: string, description?: string) => {
  const builder = new LabelBuilder().setLabel(text.slice(0, DiscordLimits.modalLabelLength));
  return description ? builder.setDescription(description.slice(0, DiscordLimits.optionLabelLength)) : builder;
};
const modal = (customId: string, title: string) => new ModalBuilder().setCustomId(customId).setTitle(title.slice(0, DiscordLimits.modalTitleLength));
const textInput = (customId: string, maxLength: number, { paragraph = false, required = false, value, placeholder }: TextOptions = {}) => {
  const input = new TextInputBuilder()
    .setCustomId(customId)
    .setStyle(paragraph ? TextInputStyle.Paragraph : TextInputStyle.Short)
    .setMaxLength(maxLength)
    .setRequired(required);
  if (value) input.setValue(value.slice(0, maxLength));
  if (placeholder) input.setPlaceholder(placeholder);
  return input;
};
interface TextOptions {
  paragraph?: boolean;
  required?: boolean;
  value?: string | null;
  placeholder?: string;
}

/** The fields of a new message: its name and where it's posted. */
function createFields(t: Translate, name?: string, channelId?: string): LabelBuilder[] {
  const channel = new ChannelSelectMenuBuilder()
    .setCustomId(FIELD.channel)
    .setChannelTypes(...CHANNEL_TYPES)
    .setRequired(false);
  if (channelId) channel.setDefaultChannels(channelId);
  return [
    label(t('customMessages.create.name'), t('customMessages.create.nameDescription')).setTextInputComponent(
      textInput(FIELD.name, MAX_NAME_LENGTH, { required: true, value: name }),
    ),
    label(t('customMessages.create.channel'), t('customMessages.create.channelDescription')).setChannelSelectMenuComponent(channel),
  ];
}

/** The popup that creates a message, with its name, where it's posted, and the link of one to copy. */
export const buildCreateModal = (t: Translate): ModalBuilder =>
  modal(`${MODAL}${KIND.create}`, t('customMessages.create.title')).addLabelComponents(
    ...createFields(t),
    label(t('customMessages.create.copy'), t('customMessages.create.copyDescription')).setTextInputComponent(
      textInput(FIELD.link, MAX_LINK_LENGTH, { placeholder: 'https://discord.com/channels/' }),
    ),
  );

/** The popup that copies a message the bot didn't build into a new one, named after its heading and for the same channel. */
export function buildCopyModal(message: Message<true>, t: Translate): ModalBuilder {
  const name = suggestName(convertMessage(messageSource(message), []).content);
  const channel = message.guild.channels.cache.get(message.channelId);
  const isPostable = channel && CHANNEL_TYPES.some((type) => type === channel.type);
  return modal(`${MODAL}${KIND.copy}:${message.channelId}:${message.id}`, t('customMessages.copy.title'))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('customMessages.copy.explanation')))
    .addLabelComponents(...createFields(t, name, isPostable ? channel.id : undefined));
}

/** The popup with a text block's text, mentions turned into names, as they're typed. */
export function buildTextModal(message: CustomMessage, blockId: string, text: string | null, guild: Guild, t: Translate): ModalBuilder {
  return modal(`${MODAL}${KIND.text}:${message.id}:${blockId}`, t('customMessages.text.title')).addLabelComponents(
    label(t('customMessages.text.label'), t('customMessages.text.description')).setTextInputComponent(
      textInput(FIELD.text, DiscordLimits.messageTextLength, {
        paragraph: true,
        required: true,
        value: text && mentionsToNames(text, mentionTargets(guild)),
        placeholder: t('customMessages.text.placeholder'),
      }),
    ),
  );
}

/** The popup of one picture: upload a new one or link one, its description, and whether it's a spoiler. */
export function buildPictureModal(message: CustomMessage, blockId: string, itemId: string, picture: Picture | null, t: Translate): ModalBuilder {
  const uploadHint = !picture || 'url' in picture.source ? 'uploadDescription' : 'card' in picture.source ? 'cardKeep' : 'uploadKeep';
  return modal(`${MODAL}${KIND.picture}:${message.id}:${blockId}:${itemId}`, t('customMessages.picture.modalTitle')).addLabelComponents(
    label(t('customMessages.picture.uploadLabel'), t(`customMessages.picture.${uploadHint}`)).setFileUploadComponent(
      new FileUploadBuilder().setCustomId(FIELD.upload).setFileTypes('image').setMinValues(0).setMaxValues(1).setRequired(false),
    ),
    label(t('customMessages.picture.linkLabel'), t('customMessages.picture.linkDescription')).setTextInputComponent(
      textInput(FIELD.link, MAX_LINK_LENGTH, { value: picture && 'url' in picture.source ? picture.source.url : null, placeholder: 'https://' }),
    ),
    label(t('customMessages.picture.descriptionLabel'), t('customMessages.picture.descriptionDescription')).setTextInputComponent(
      textInput(FIELD.description, MAX_PICTURE_DESCRIPTION_LENGTH, { paragraph: true, value: picture?.description }),
    ),
    label(t('customMessages.picture.spoilerLabel'), t('customMessages.picture.spoilerDescription')).setCheckboxComponent(
      new CheckboxBuilder().setCustomId(FIELD.spoiler).setDefault(picture?.spoiler ?? false),
    ),
  );
}

/** The popup that adds pictures to a block, or a new block of them: uploads and links together, as many as there's room for. */
export function buildAddPicturesModal(message: CustomMessage, blockId: string, room: number, t: Translate): ModalBuilder {
  return modal(`${MODAL}${KIND.pictures}:${message.id}:${blockId}`, t('customMessages.pictures.title')).addLabelComponents(
    label(t('customMessages.pictures.uploadLabel'), t('customMessages.pictures.uploadDescription', { count: room })).setFileUploadComponent(
      new FileUploadBuilder().setCustomId(FIELD.upload).setFileTypes('image').setMinValues(0).setMaxValues(room).setRequired(false),
    ),
    label(t('customMessages.pictures.linksLabel'), t('customMessages.pictures.linksDescription')).setTextInputComponent(
      textInput(FIELD.links, MAX_LINK_LENGTH * 2, { paragraph: true, placeholder: 'https://' }),
    ),
  );
}

const radio = (customId: string, options: { value: string; label: string; description?: string }[], selected: string) =>
  new RadioGroupBuilder()
    .setCustomId(customId)
    .setRequired(true)
    .addOptions(
      options.map((option) => {
        const builder = new RadioGroupOptionBuilder()
          .setValue(option.value)
          .setLabel(option.label)
          .setDefault(option.value === selected);
        return option.description ? builder.setDescription(option.description) : builder;
      }),
    );

/**
 * The popup of a button, with the fields of what it does: a link, the message it shows, or a role. Null for a button that shows a message
 * when there's no other message to show.
 */
export function buildButtonModal(
  type: ButtonActionType,
  message: CustomMessage,
  others: CustomMessage[],
  blockId: string,
  itemId: string,
  button: MessageButton | null,
  t: Translate,
): ModalBuilder | null {
  const action = button?.action.type === type ? button.action : null;
  const builder = modal(`${MODAL}${KIND.button}:${type}:${message.id}:${blockId}:${itemId}`, t(`customMessages.buttonTypes.${type}`)).addLabelComponents(
    label(t('customMessages.button.label'), t('customMessages.button.labelDescription')).setTextInputComponent(
      textInput(FIELD.label, DiscordLimits.buttonLabelLength, { value: button?.label }),
    ),
    label(t('customMessages.button.emoji'), t('customMessages.button.emojiDescription')).setTextInputComponent(
      textInput(FIELD.emoji, MAX_EMOJI_LENGTH, { value: button?.emoji, placeholder: t('customMessages.button.emojiPlaceholder') }),
    ),
  );

  if (type === 'link') {
    return builder.addLabelComponents(
      label(t('customMessages.button.link'), t('customMessages.button.linkDescription')).setTextInputComponent(
        textInput(FIELD.link, MAX_LINK_LENGTH, { required: true, value: action?.type === 'link' ? action.url : null, placeholder: 'https://' }),
      ),
    );
  }

  if (type === 'message') {
    const targets = others.filter((other) => other.id !== message.id).slice(0, DiscordLimits.selectOptions);
    if (targets.length === 0) return null;
    const selected = action?.type === 'message' ? action.messageId : null;
    builder.addLabelComponents(
      label(t('customMessages.button.message'), t('customMessages.button.messageDescription')).setStringSelectMenuComponent(
        new StringSelectMenuBuilder()
          .setCustomId(FIELD.target)
          .setRequired(true)
          .addOptions(
            targets.map((target) =>
              new StringSelectMenuOptionBuilder()
                .setValue(target.id)
                .setLabel(target.name)
                .setDefault(target.id === selected)
                .setDescription(t(target.published ? 'customMessages.button.messagePosted' : 'customMessages.button.messageNotPosted')),
            ),
          ),
      ),
    );
  }

  if (type === 'role') {
    const role = new RoleSelectMenuBuilder().setCustomId(FIELD.role).setRequired(true);
    if (action?.type === 'role') role.setDefaultRoles(action.roleId);
    builder.addLabelComponents(
      label(t('customMessages.button.role'), t('customMessages.button.roleDescription')).setRoleSelectMenuComponent(role),
      label(t('customMessages.button.mode')).setRadioGroupComponent(
        radio(
          FIELD.mode,
          ROLE_MODES.map((mode) => ({
            value: mode,
            label: t(`customMessages.button.modes.${mode}`),
            description: t(`customMessages.button.modes.${mode}Description`),
          })),
          action?.type === 'role' ? action.mode : 'toggle',
        ),
      ),
    );
  }

  return builder.addLabelComponents(
    label(t('customMessages.button.color')).setRadioGroupComponent(
      radio(
        FIELD.color,
        BUTTON_COLORS.map((color) => ({ value: color, label: t(`customMessages.button.colors.${color}`) })),
        button?.color ?? 'secondary',
      ),
    ),
  );
}

type Result = MessageContent | { error: string };

/** Find a block of the draft, wherever it is, or null if it was taken out meanwhile. */
const blockIn = (draft: MessageContent, blockId: string) => findBlock(draft, blockId)?.block ?? null;
const outdated = (t: Translate) => ({ error: t('customMessages.outdated') });

/** The text typed into a text block's popup, with names turned into mentions. */
function readText(interaction: ModalSubmitInteraction<'cached'>) {
  return namesToMentions(interaction.fields.getTextInputValue(FIELD.text).trim(), mentionTargets(interaction.guild));
}

/** The picture of a picture popup: a new upload, a link, or the one it had, with its description and spoiler. */
async function readPicture(interaction: ModalSubmitInteraction<'cached'>, current: Picture | null, t: Translate): Promise<Picture | { error: string }> {
  const uploads = [...(interaction.fields.getUploadedFiles(FIELD.upload)?.values() ?? [])];
  const link = interaction.fields.getTextInputValue(FIELD.link).trim();
  const description = interaction.fields.getTextInputValue(FIELD.description).trim() || null;
  const spoiler = interaction.fields.getCheckbox(FIELD.spoiler);

  let source: Picture['source'];
  if (uploads.length > 0) {
    const stored = await storeUploads(interaction.guildId, uploads, t);
    if ('error' in stored) return stored;
    source = { upload: stored[0]! };
  } else if (link) {
    if (!isHttpsLink(link)) return { error: t('customMessages.picture.invalidLink') };
    source = { url: link };
  } else if (current && !('url' in current.source)) {
    source = current.source;
  } else {
    return { error: t('customMessages.picture.none') };
  }
  return { id: current?.id ?? newId(), source, description, spoiler };
}

/** The button of a button popup, checked: it needs a label or an emoji, and what it does has to work. */
function readButton(
  interaction: ModalSubmitInteraction<'cached'>,
  type: ButtonActionType,
  message: CustomMessage,
  others: CustomMessage[],
  current: MessageButton | null,
  t: Translate,
): MessageButton | { error: string } {
  const label = interaction.fields.getTextInputValue(FIELD.label).trim() || null;
  const emojiInput = interaction.fields.getTextInputValue(FIELD.emoji).trim();
  const emoji = emojiInput ? parseEmoji(emojiInput, serverEmojis(interaction.guild)) : null;
  if (emojiInput && !emoji) return { error: t('customMessages.button.invalidEmoji') };
  if (!label && !emoji) return { error: t('customMessages.button.empty') };

  let action: ButtonAction;
  if (type === 'link') {
    const url = interaction.fields.getTextInputValue(FIELD.link).trim();
    if (!isButtonLink(url)) return { error: t('customMessages.button.invalidLink') };
    action = { type, url };
  } else if (type === 'message') {
    const targetId = interaction.fields.getStringSelectValues(FIELD.target)[0];
    if (!targetId || targetId === message.id || !others.some((other) => other.id === targetId)) return outdated(t);
    action = { type, messageId: targetId };
  } else {
    const roleId = interaction.fields.getSelectedRoles(FIELD.role)?.first()?.id;
    if (!roleId) return outdated(t);
    // Only a role the button didn't give before is checked, so one picked by someone else can stay
    const before = current?.action.type === 'role' ? current.action.roleId : null;
    const refusal = roleId === before ? null : roleRefusal(interaction.guild, roleId, interaction.member, t);
    if (refusal) return { error: refusal };
    const mode = interaction.fields.getRadioGroup(FIELD.mode) as RoleMode | null;
    action = { type, roleId, mode: mode && ROLE_MODES.includes(mode) ? mode : 'toggle' };
  }

  // Link buttons are always grey, so their popup doesn't ask
  const color = type === 'link' ? null : (interaction.fields.getRadioGroup(FIELD.color) as ButtonColor | null);
  return { id: current?.id ?? newId(), label, emoji, color: color && BUTTON_COLORS.includes(color) ? color : 'secondary', action };
}

/** Create a message from its popup, or a copy of the message the popup was opened for, and show its editor. */
async function submitCreate(interaction: ModalSubmitInteraction<'cached'>, t: Translate, copy?: CopyTarget) {
  const name = interaction.fields.getTextInputValue(FIELD.name).trim();
  const channelId = interaction.fields.getSelectedChannels(FIELD.channel, false, [...CHANNEL_TYPES])?.first()?.id ?? null;
  if (copy) return createAndOpen(interaction, name, channelId, t, copy);

  const link = interaction.fields.getTextInputValue(FIELD.link).trim();
  return createAndOpen(interaction, name, channelId, t, link || null);
}

/**
 * Create a message and show its editor in place of what the command or button was on. Refused when the server has as many as it can, or the
 * bot can't post in the channel.
 * @param copy A message to copy into it, or its link, as it was typed. Refused when that can't be read or has nothing to copy.
 */
export async function createAndOpen(
  interaction: ModalSubmitInteraction<'cached'> | ChatInputCommandInteraction<'cached'>,
  name: string,
  channelId: string | null,
  t: Translate,
  copy: CopyTarget | string | null = null,
) {
  if (!name) return sendError(interaction, t('customMessages.create.blankName'));
  if ((await countCustomMessages(interaction.guildId)) >= MAX_CUSTOM_MESSAGES) {
    return sendError(interaction, t('customMessages.create.maximum', { max: formatNumber(MAX_CUSTOM_MESSAGES, t) }));
  }
  const missing = channelId ? missingBotPermissions(interaction.guild, channelId, CUSTOM_MESSAGE_CHANNEL_PERMISSIONS) : [];
  if (channelId && missing.length > 0) {
    return sendError(
      interaction,
      t('settings.channel.botPermissionsRefused', { channel: channelMention(channelId), permissions: formatPermissions(missing, t) }),
    );
  }
  if (!copy) {
    const message = await createCustomMessage(interaction.guildId, name, channelId);
    return interaction.editReply(renderEditor(message, await loadEditorContext(interaction.guild), t));
  }

  const target = typeof copy === 'string' ? parseMessageLink(copy) : copy;
  if (!target || ('guildId' in target && target.guildId !== interaction.guildId)) return sendError(interaction, t('customMessages.copy.invalidLink'));
  const copied = await copyContent(interaction.guild, interaction.member, target, t);
  if ('error' in copied) return sendError(interaction, copied.error);
  const { message, complete } = await createFilledMessage(interaction.guildId, name, channelId, copied.content);
  const lost = complete ? copied.lost : copied.lost.add('pictures');
  const notice = await copyNotice(message, lost, t);
  const editor = renderEditor(message, await loadEditorContext(interaction.guild), t);
  return interaction.editReply(withNotice(notice, lost.size > 0 ? 'warning' : 'success', editor));
}

/** Save a text block's popup, as a new block at the end or in place of the block's text. */
function submitText(interaction: ModalSubmitInteraction<'cached'>, blockId: string, t: Translate) {
  const text = readText(interaction);
  return (draft: MessageContent): Result => {
    if (!text) return { error: t('customMessages.text.empty') };
    const added = parseNew(blockId);
    if (added) return placePart(draft, { id: newId(), type: 'text', text, accessory: null }, added.boxId);
    const block = blockIn(draft, blockId);
    if (block?.type !== 'text') return outdated(t);
    block.text = text;
    return draft;
  };
}

/** Save a picture's popup: a picture in a block of them, or the one beside a text. */
function submitPicture(interaction: ModalSubmitInteraction<'cached'>, blockId: string, itemId: string, t: Translate) {
  return async (draft: MessageContent): Promise<Result> => {
    const block = blockIn(draft, blockId);
    if (block?.type === 'text' && itemId === BESIDE) {
      const current = block.accessory?.type === 'picture' ? block.accessory.picture : null;
      const picture = await readPicture(interaction, current, t);
      if ('error' in picture) return picture;
      block.accessory = { type: 'picture', picture };
      return draft;
    }
    if (block?.type !== 'pictures') return outdated(t);
    const index = block.pictures.findIndex((picture) => picture.id === itemId);
    if (index < 0) return outdated(t);
    const picture = await readPicture(interaction, block.pictures[index]!, t);
    if ('error' in picture) return picture;
    block.pictures[index] = picture;
    return draft;
  };
}

/** Save the popup that adds pictures, to a block or as a new block of them. */
function submitPictures(interaction: ModalSubmitInteraction<'cached'>, blockId: string, t: Translate) {
  const uploads = [...(interaction.fields.getUploadedFiles(FIELD.upload)?.values() ?? [])];
  const links = interaction.fields
    .getTextInputValue(FIELD.links)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return async (draft: MessageContent): Promise<Result> => {
    if (uploads.length === 0 && links.length === 0) return { error: t('customMessages.picture.none') };
    const invalid = links.find((link) => !isHttpsLink(link));
    if (invalid) return { error: t('customMessages.picture.invalidLink') };

    const added = parseNew(blockId);
    const existing = added ? null : blockIn(draft, blockId);
    if (!added && existing?.type !== 'pictures') return outdated(t);
    const block: Extract<Block, { type: 'pictures' }> = existing?.type === 'pictures' ? existing : { id: newId(), type: 'pictures', pictures: [] };
    if (block.pictures.length + uploads.length + links.length > MAX_GALLERY_PICTURES) {
      return { error: t('customMessages.pictures.tooMany', { max: MAX_GALLERY_PICTURES }) };
    }

    const stored = uploads.length > 0 ? await storeUploads(interaction.guildId, uploads, t) : [];
    if ('error' in stored) return stored;
    const picture = (source: Picture['source']): Picture => ({ id: newId(), source, description: null, spoiler: false });
    block.pictures.push(...stored.map((upload) => picture({ upload })), ...links.map((url) => picture({ url })));
    return existing ? draft : placePart(draft, block, added?.boxId ?? null);
  };
}

/** Save a button's popup: a new block with it, a button added to a block or changed in it, or the button beside a text. */
function submitButton(
  interaction: ModalSubmitInteraction<'cached'>,
  type: ButtonActionType,
  blockId: string,
  itemId: string,
  others: CustomMessage[],
  t: Translate,
) {
  return (draft: MessageContent, message: CustomMessage): Result => {
    const added = parseNew(blockId);
    if (added) {
      const button = readButton(interaction, type, message, others, null, t);
      if ('error' in button) return button;
      return placePart(draft, { id: newId(), type: 'buttons', buttons: [button] }, added.boxId);
    }

    const block = blockIn(draft, blockId);
    if (block?.type === 'text' && itemId === BESIDE) {
      const current = block.accessory?.type === 'button' ? block.accessory.button : null;
      const button = readButton(interaction, type, message, others, current, t);
      if ('error' in button) return button;
      block.accessory = { type: 'button', button };
      return draft;
    }
    if (block?.type !== 'buttons') return outdated(t);

    if (itemId === NEW) {
      if (block.buttons.length >= DiscordLimits.buttonsPerRow) return { error: t('customMessages.block.rowFull', { max: DiscordLimits.buttonsPerRow }) };
      const button = readButton(interaction, type, message, others, null, t);
      if ('error' in button) return button;
      block.buttons.push(button);
      return draft;
    }
    const index = block.buttons.findIndex((button) => button.id === itemId);
    if (index < 0) return outdated(t);
    const button = readButton(interaction, type, message, others, block.buttons[index]!, t);
    if ('error' in button) return button;
    block.buttons[index] = button;
    return draft;
  };
}

/** Handle a submitted popup of the editor. Everything it's for is in its custom ID, so it works however long it was open. */
export async function handleCustomMessageModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  const [kind, ...parts] = interaction.customId.slice(MODAL.length).split(':');
  // All others are opened from the editor or the list, which they change
  const isCopy = kind === KIND.copy;
  if (!interaction.inCachedGuild() || (!isCopy && !interaction.isFromMessage())) return sendError(interaction, t('system.outdated'));
  // Checked again, as the popup may have been open while permissions changed
  if (!interaction.memberPermissions.has('ManageGuild')) {
    return sendError(interaction, t('system.modal.permissions', { permissions: t('permission.ManageGuild') }));
  }

  // Answered first, as uploads take a moment to be fetched
  if (isCopy) {
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
    const [channelId = '', messageId = ''] = parts;
    return submitCreate(interaction, t, { channelId, messageId });
  }
  if (!interaction.isFromMessage()) return;
  await interaction.deferUpdate();
  if (kind === KIND.create) return submitCreate(interaction, t);

  const type = kind === KIND.button ? (parts.shift() as ButtonActionType) : null;
  const [messageId, blockId, itemId] = parts;
  if (!messageId || !blockId) return sendError(interaction, t('system.outdated'));
  const others = type === 'message' ? await getCustomMessages(interaction.guildId) : [];

  const change =
    kind === KIND.text
      ? submitText(interaction, blockId, t)
      : kind === KIND.picture && itemId
        ? submitPicture(interaction, blockId, itemId, t)
        : kind === KIND.pictures
          ? submitPictures(interaction, blockId, t)
          : kind === KIND.button && type && itemId
            ? submitButton(interaction, type, blockId, itemId, others, t)
            : null;
  if (!change) return sendError(interaction, t('system.outdated'));

  const outcome = await editDraft(interaction.guildId, messageId, change, t);
  if ('error' in outcome) return sendError(interaction, outcome.error);

  // A new block shows in the list it was added to, on its last page. Changes to a block show on its page
  const { message } = outcome;
  const context = await loadEditorContext(interaction.guild);
  const added = parseNew(blockId);
  const block = added ? null : blockIn(message.draft, blockId);
  return interaction.editReply(
    block
      ? // On the page of the picture that was changed, or of the last picture for added ones
        renderBlock(message, block, context, t, picturePage(block, kind === KIND.picture ? itemId : undefined))
      : renderListOf(message, blockId, context, t, added?.boxId),
  );
}

/** A message of the server for the editor's buttons, or null if it's gone or another server's. */
export async function findCustomMessage(guildId: string, messageId: string) {
  const message = await getCustomMessage(messageId);
  return message?.guildId === guildId ? message : null;
}
