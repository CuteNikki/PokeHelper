import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  channelMention,
  ContainerBuilder,
  type Guild,
  messageLink,
  roleMention,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import { getCustomMessages, getMessageFileInfo, hasUnpostedChanges, type CustomMessage } from 'database/customMessages';

import { cardPermissions } from 'utility/cards/message';
import { formatPermissions } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { buttonIcon, textIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import type { IconName } from 'utility/icons';
import {
  BUTTON_ACTION_TYPES,
  countComponents,
  countText,
  MAX_CUSTOM_MESSAGES,
  MAX_GALLERY_PICTURES,
  MAX_MESSAGE_COMPONENTS,
  type Block,
  type BlockOf,
  type Box,
  boxesOf,
  type ButtonActionType,
  findBlock,
  isBox,
  isEmptyContent,
  type MessageButton,
  type MessageContent,
  type Part,
  type Picture,
  uploadsOf,
} from 'utility/messages/content';
import { CUSTOM_MESSAGE_CHANNEL_PERMISSIONS } from 'utility/messages/manage';
import { buildPageRow, clampPage } from 'utility/pagination';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { getRoleProblem } from 'utility/roles';
import { missingBotPermissions } from 'utility/settings';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/**
 * Custom IDs of the editor's buttons, selects and popups, followed by what they act on, like `cmsgcfg:block:<message>:<block>`.
 * Everything they need is in them, so they keep working however late they're used.
 */
export const CUSTOM_MESSAGE_CONFIG_ID = {
  prefix: 'cmsgcfg:',
  list: 'cmsgcfg:list:',
  open: 'cmsgcfg:open:',
  create: 'cmsgcfg:new',
  block: 'cmsgcfg:block:',
  box: 'cmsgcfg:box:',
  boxSpoiler: 'cmsgcfg:box-spoiler:',
  moveUp: 'cmsgcfg:up:',
  moveDown: 'cmsgcfg:down:',
  removeBlock: 'cmsgcfg:remove-block:',
  editBlock: 'cmsgcfg:edit:',
  editItem: 'cmsgcfg:item:',
  addPictures: 'cmsgcfg:add-pictures:',
  line: 'cmsgcfg:line:',
  spacing: 'cmsgcfg:spacing:',
  post: 'cmsgcfg:post:',
  preview: 'cmsgcfg:preview:',
  discard: 'cmsgcfg:discard:',
  settings: 'cmsgcfg:settings:',
  delete: 'cmsgcfg:delete:',
  confirmDelete: 'cmsgcfg:confirm-delete:',
  confirmDeleteKeepPost: 'cmsgcfg:confirm-delete-keep-post:',
  /** Selects: adding a block, what's beside a text, adding a button, and taking a picture or button out. */
  addBlock: 'cmsgcfg:add:',
  beside: 'cmsgcfg:beside:',
  addButton: 'cmsgcfg:add-button:',
  removeItem: 'cmsgcfg:remove-item:',
  /** Select: which box a block is in, or none. */
  place: 'cmsgcfg:place:',
  /** Popups, see `utility/messages/modals`. */
  modal: 'cmsgcfg:m:',
} as const;

/** How many blocks a page of the editor shows, and messages a page of the list, so each fits in a message's 40 components. */
const BLOCKS_PER_PAGE = 6;
const MESSAGES_PER_PAGE = 8;
/** How many pictures a page of a block of them shows, each with a button to edit it. */
const PICTURES_PER_PAGE = 5;
/** How much of a text shows in the editor's list of blocks, and on its own page. */
const SUMMARY_LENGTH = 80;
const TEXT_PREVIEW_LENGTH = 1000;
/** A byte count shown in megabytes. */
const MEGABYTE = 1024 * 1024;

export const BLOCK_ICONS: Record<Block['type'], IconName> = {
  text: 'type',
  pictures: 'image',
  divider: 'separator-horizontal',
  buttons: 'rectangle-horizontal',
};
export const BOX_ICON: IconName = 'folder';
export const BUTTON_ACTION_ICONS: Record<ButtonActionType, IconName> = { link: 'link', message: 'message-square', role: 'tag' };
/** The value of the select beside a text for nothing beside it, and a picture. Buttons go by what they do. */
export const BESIDE_NOTHING = 'nothing';
export const BESIDE_PICTURE = 'picture';
/** In place of a block or item ID: a new one, and the picture or button beside a text. */
export const NEW = 'new';
export const BESIDE = 'beside';
/** The value of the select of where a block is for the message itself, outside of the boxes. */
export const OUTSIDE = 'outside';

/** Where a new block goes, in place of its ID: the message itself, or a box, as `new-<box>`. */
export const newIn = (boxId: string | null) => (boxId ? `${NEW}-${boxId}` : NEW);

/** Whether an ID in place of a block's is a new one, with the box it goes into, or null for the message itself. */
export function parseNew(blockId: string): { boxId: string | null } | null {
  if (blockId === NEW) return { boxId: null };
  return blockId.startsWith(`${NEW}-`) ? { boxId: blockId.slice(NEW.length + 1) } : null;
}

const id = (prefix: string, ...parts: (string | number)[]) => `${prefix}${parts.join(':')}`;

/** What the editor needs besides the message: the server's other messages, which buttons can show, and the uploads there are. */
export interface EditorContext {
  guild: Guild;
  messages: CustomMessage[];
  files: Map<string, { id: string; name: string; size: number }>;
}

export async function loadEditorContext(guild: Guild): Promise<EditorContext> {
  const [messages, files] = await Promise.all([getCustomMessages(guild.id), getMessageFileInfo(guild.id)]);
  return { guild, messages, files };
}

/** The first line of a text without its heading marks, to tell blocks apart. */
function firstLine(text: string): string {
  const line = text.split('\n').find((candidate) => candidate.trim()) ?? '';
  return shorten(line.replace(/^#{1,3}\s+|^-#\s+/, '').trim(), SUMMARY_LENGTH);
}

/** How a button is called in the editor: its emoji and label. */
export const buttonName = (button: MessageButton) => [button.emoji, button.label].filter(Boolean).join(' ');

/** What a button does, in a few words. */
function buttonTarget(button: MessageButton, context: EditorContext, t: Translate): string {
  switch (button.action.type) {
    case 'link':
      return t('customMessages.button.target.link', { url: button.action.url });
    case 'message': {
      const targetId = button.action.messageId;
      const target = context.messages.find((message) => message.id === targetId);
      return target ? t('customMessages.button.target.message', { name: target.name }) : t('customMessages.button.target.messageGone');
    }
    case 'role':
      return t(`customMessages.button.target.role.${button.action.mode}`, { role: roleMention(button.action.roleId) });
  }
}

/** What's wrong with a button, like a role the bot can't give or a message that was deleted, or null if nothing is. */
function buttonWarning(button: MessageButton, context: EditorContext, t: Translate): string | null {
  const action = button.action;
  if (action.type === 'message' && !context.messages.some((message) => message.id === action.messageId)) return t('customMessages.button.warning.messageGone');
  if (action.type === 'message' && !context.messages.find((message) => message.id === action.messageId)?.published) {
    return t('customMessages.button.warning.messageNotPosted');
  }
  if (action.type === 'role') {
    if (!context.guild.roles.cache.has(action.roleId)) return t('customMessages.button.warning.roleGone');
    const problem = getRoleProblem(context.guild, action.roleId);
    if (problem) return t('settings.role.cantAssign', { reason: t(`settings.role.${problem}`) });
  }
  return null;
}

const warning = (text: string, t: Translate) => t('settings.warning', { warning: text });

/** Whether a picture is an upload that's gone. */
const isMissing = (picture: Picture, context: EditorContext) => 'upload' in picture.source && !context.files.has(picture.source.upload);

/** The details of a block under its name, in the editor's list. */
function blockDetails(block: Block, context: EditorContext, t: Translate): string[] {
  switch (block.type) {
    case 'text': {
      const lines = [firstLine(block.text) || t('customMessages.block.emptyText')];
      if (block.accessory?.type === 'picture') {
        lines.push(t('customMessages.block.besidePicture'));
        if (isMissing(block.accessory.picture, context)) lines.push(warning(t('customMessages.picture.missing'), t));
      }
      if (block.accessory?.type === 'button') {
        lines.push(t('customMessages.block.besideButton', { button: buttonName(block.accessory.button) }));
        const problem = buttonWarning(block.accessory.button, context, t);
        if (problem) lines.push(warning(problem, t));
      }
      return lines;
    }
    case 'pictures': {
      const lines = [t('customMessages.block.pictures', { count: block.pictures.length })];
      if (block.pictures.some((picture) => isMissing(picture, context))) lines.push(warning(t('customMessages.picture.missing'), t));
      return lines;
    }
    case 'divider':
      return [t(`customMessages.block.divider.${block.line ? 'line' : 'space'}.${block.spacing}`)];
    case 'buttons': {
      const lines = [block.buttons.map(buttonName).join(', ') || t('customMessages.block.noButtons')];
      if (block.buttons.some((button) => buttonWarning(button, context, t))) lines.push(warning(t('customMessages.block.buttonProblems'), t));
      return lines;
    }
  }
}

/** The details of a box under its name, in the editor's list. */
function boxDetails(box: Box, t: Translate): string[] {
  const lines = [t('customMessages.box.blocks', { count: box.blocks.length })];
  if (box.spoiler) lines.push(t('customMessages.box.hidden'));
  return lines;
}

/** A box's place among the message's parts, counted from 1, to tell boxes apart. */
const boxPosition = (message: CustomMessage, boxId: string) => message.draft.parts.findIndex((part) => part.id === boxId) + 1;

/** The list a block or box is in: a box's blocks, or the message's parts. */
function listOf(message: CustomMessage, id: string): { list: Part[]; box: Box | null } {
  const found = findBlock(message.draft, id);
  return found?.box ? { list: found.box.blocks, box: found.box } : { list: message.draft.parts, box: null };
}

/**
 * A page of a list of parts, each with a button that opens it, and the buttons to page through them.
 * @param pageId The custom ID of a button that shows another page of the list.
 */
function addPartList(
  container: ContainerBuilder,
  message: CustomMessage,
  list: Part[],
  pageId: (kind: string, target: number) => string,
  context: EditorContext,
  t: Translate,
  requestedPage: number,
) {
  const { page, pages } = clampPage(requestedPage, list.length, BLOCKS_PER_PAGE);
  if (list.length === 0) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('customMessages.editor.empty')));
  list.slice(page * BLOCKS_PER_PAGE, (page + 1) * BLOCKS_PER_PAGE).forEach((part, index) => {
    const position = page * BLOCKS_PER_PAGE + index + 1;
    const type = isBox(part) ? t('customMessages.blockTypes.box') : t(`customMessages.blockTypes.${part.type}`);
    const icon = textIcon(isBox(part) ? BOX_ICON : BLOCK_ICONS[part.type]);
    const details = isBox(part) ? boxDetails(part, t) : blockDetails(part, context, t);
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent([t('customMessages.editor.block', { position, type, icon }), ...details.map((line) => subtext(line))].join('\n')),
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(id(isBox(part) ? CUSTOM_MESSAGE_CONFIG_ID.box : CUSTOM_MESSAGE_CONFIG_ID.block, message.id, part.id))
            .setLabel(t('customMessages.editor.open'))
            .setEmoji(buttonIcon('pencil'))
            .setStyle(ButtonStyle.Secondary),
        ),
    );
  });
  if (pages > 1) container.addActionRowComponents(buildPageRow(page, pages, pageId, t, { goto: false, short: true }));
}

/** Where the message is posted, or why it isn't, and whether it has changes members don't see yet. */
function statusLines(message: CustomMessage, context: EditorContext, t: Translate): string[] {
  const { guild } = context;
  const lines: string[] = [];
  if (!message.channelId) {
    lines.push(t('customMessages.editor.noChannel'));
  } else if (!guild.channels.cache.has(message.channelId)) {
    lines.push(warning(t('customMessages.editor.missingChannel'), t));
  } else {
    lines.push(t('customMessages.editor.channel', { channel: channelMention(message.channelId) }));
    const missing = missingBotPermissions(guild, message.channelId, [
      ...CUSTOM_MESSAGE_CHANNEL_PERMISSIONS,
      ...(uploadsOf(message.draft).length > 0 ? (['AttachFiles'] as const) : cardPermissions(message.draft)),
    ]);
    if (missing.length > 0) lines.push(warning(t('customMessages.editor.missingPermissions', { permissions: formatPermissions(missing, t) }), t));
  }

  const posted = message.channelId && message.messageId ? messageLink(message.channelId, message.messageId, guild.id) : null;
  const status = !message.published
    ? t('customMessages.editor.status.notPosted')
    : message.channelId && !message.messageId
      ? t('customMessages.editor.status.postGone')
      : hasUnpostedChanges(message)
        ? t('customMessages.editor.status.changes')
        : t('customMessages.editor.status.upToDate');
  lines.push(posted ? t('customMessages.editor.statusLinked', { status, url: posted }) : t('customMessages.editor.statusLine', { status }));
  return lines;
}

/** How full the message is, against what Discord takes. */
function limitLines(content: MessageContent, context: EditorContext, t: Translate): string[] {
  const components = countComponents(content);
  const text = countText(content);
  const lines = [
    t('customMessages.editor.components', { count: formatNumber(components, t), max: formatNumber(MAX_MESSAGE_COMPONENTS, t) }),
    t('customMessages.editor.text', { count: formatNumber(text, t), max: formatNumber(DiscordLimits.messageTextLength, t) }),
  ];
  const uploads = uploadsOf(content);
  if (uploads.length > 0) {
    const bytes = uploads.reduce((sum, upload) => sum + (context.files.get(upload)?.size ?? 0), 0);
    const megabytes = (value: number) => formatNumber(value / MEGABYTE, t, { maximumFractionDigits: 1 });
    lines.push(t('customMessages.editor.uploads', { size: megabytes(bytes), max: megabytes(DiscordLimits.uploadSize) }));
  }
  return lines;
}

/** The select that adds a block. Buttons are added by what the first one does, which opens its popup right away. */
function addBlockSelect(message: CustomMessage, boxId: string | null, t: Translate): StringSelectMenuBuilder {
  const option = (value: string, icon: IconName, label: string, description: string) =>
    new StringSelectMenuOptionBuilder().setValue(value).setEmoji(buttonIcon(icon)).setLabel(label).setDescription(description);
  return new StringSelectMenuBuilder()
    .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.addBlock, message.id, boxId ?? ''))
    .setPlaceholder(t(boxId ? 'customMessages.box.add' : 'customMessages.editor.add'))
    .addOptions(
      // Boxes don't go in boxes
      ...(boxId ? [] : [option('box', BOX_ICON, t('customMessages.blockTypes.box'), t('customMessages.blockTypes.boxDescription'))]),
      option('text', BLOCK_ICONS.text, t('customMessages.blockTypes.text'), t('customMessages.blockTypes.textDescription')),
      option('pictures', BLOCK_ICONS.pictures, t('customMessages.blockTypes.pictures'), t('customMessages.blockTypes.picturesDescription')),
      option('divider', BLOCK_ICONS.divider, t('customMessages.blockTypes.divider'), t('customMessages.blockTypes.dividerDescription')),
      ...BUTTON_ACTION_TYPES.map((type) =>
        option(`button-${type}`, BUTTON_ACTION_ICONS[type], t(`customMessages.buttonTypes.${type}`), t(`customMessages.buttonTypes.${type}Description`)),
      ),
    );
}

/** The editor of a message: where it's posted, its blocks to open, and posting it. */
export function renderEditor(message: CustomMessage, context: EditorContext, t: Translate, requestedPage = 0): ResponsePayload {
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [t('customMessages.editor.title', { name: message.name }), ...statusLines(message, context, t), ...limitLines(message.draft, context, t)].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  addPartList(
    container,
    message,
    message.draft.parts,
    (kind, target) => id(CUSTOM_MESSAGE_CONFIG_ID.open, message.id, target, kind),
    context,
    t,
    requestedPage,
  );
  const isEmpty = isEmptyContent(message.draft);

  container
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(addBlockSelect(message, null, t)))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.post, message.id))
          .setLabel(
            t(message.channelId ? (message.messageId ? 'customMessages.editor.update' : 'customMessages.editor.post') : 'customMessages.editor.publish'),
          )
          .setEmoji(buttonIcon('send'))
          .setStyle(ButtonStyle.Success)
          .setDisabled(isEmpty || (!hasUnpostedChanges(message) && !(message.channelId && !message.messageId))),
        new ButtonBuilder()
          .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.preview, message.id))
          .setLabel(t('customMessages.editor.preview'))
          .setEmoji(buttonIcon('eye'))
          .setStyle(ButtonStyle.Primary)
          .setDisabled(isEmpty),
        new ButtonBuilder()
          .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.discard, message.id))
          .setLabel(t('customMessages.editor.discard'))
          .setEmoji(buttonIcon('rotate-ccw'))
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(!message.published || !hasUnpostedChanges(message)),
        new ButtonBuilder()
          .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.settings, message.id))
          .setLabel(t('customMessages.editor.settings'))
          .setEmoji(buttonIcon('settings'))
          .setStyle(ButtonStyle.Secondary),
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(backButton(id(CUSTOM_MESSAGE_CONFIG_ID.list, 0), t('customMessages.editor.back'))),
    );

  // Texts are shown with their mentions, which mustn't ping anyone
  return quietMessageOf(container);
}

const backButton = (customId: string, label: string) =>
  new ButtonBuilder().setCustomId(customId).setLabel(label).setEmoji(buttonIcon('chevron-left')).setStyle(ButtonStyle.Secondary);

const editButton = (customId: string, t: Translate) =>
  new ButtonBuilder().setCustomId(customId).setLabel(t('customMessages.editor.edit')).setEmoji(buttonIcon('pencil')).setStyle(ButtonStyle.Primary);

/** A section for a button of a block, with what it does and a button to edit it. */
function buttonSection(message: CustomMessage, block: Block, button: MessageButton, itemId: string, context: EditorContext, t: Translate) {
  const lines = [`**${buttonName(button)}**`, subtext(buttonTarget(button, context, t))];
  const problem = buttonWarning(button, context, t);
  if (problem) lines.push(warning(problem, t));
  return new SectionBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
    .setButtonAccessory(editButton(id(CUSTOM_MESSAGE_CONFIG_ID.editItem, message.id, block.id, itemId), t));
}

/** A section for a picture of a block, with where it's from and a button to edit it. */
function pictureSection(message: CustomMessage, block: Block, picture: Picture, itemId: string, position: number, context: EditorContext, t: Translate) {
  const source =
    'url' in picture.source
      ? t('customMessages.picture.link', { url: picture.source.url })
      : 'card' in picture.source
        ? t('customMessages.picture.card')
        : t('customMessages.picture.upload', { name: context.files.get(picture.source.upload)?.name ?? '?' });
  const lines = [t('customMessages.picture.title', { position }), subtext(source)];
  if (picture.description) lines.push(subtext(t('customMessages.picture.description', { description: shorten(picture.description, SUMMARY_LENGTH) })));
  if (picture.spoiler) lines.push(subtext(t('customMessages.picture.spoiler')));
  if (isMissing(picture, context)) lines.push(warning(t('customMessages.picture.missing'), t));
  return new SectionBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
    .setButtonAccessory(editButton(id(CUSTOM_MESSAGE_CONFIG_ID.editItem, message.id, block.id, itemId), t));
}

function textBlockParts(container: ContainerBuilder, message: CustomMessage, block: BlockOf<'text'>, context: EditorContext, t: Translate) {
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent([t('customMessages.block.text'), shorten(block.text, TEXT_PREVIEW_LENGTH)].join('\n')))
      .setButtonAccessory(editButton(id(CUSTOM_MESSAGE_CONFIG_ID.editBlock, message.id, block.id), t)),
  );
  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));

  const accessory = block.accessory;
  const selected = !accessory ? BESIDE_NOTHING : accessory.type === 'picture' ? BESIDE_PICTURE : `button-${accessory.button.action.type}`;
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`${t('customMessages.block.beside')}\n${subtext(t('customMessages.block.besideDescription'))}`),
  );
  if (accessory?.type === 'picture') container.addSectionComponents(pictureSection(message, block, accessory.picture, BESIDE, 1, context, t));
  if (accessory?.type === 'button') container.addSectionComponents(buttonSection(message, block, accessory.button, BESIDE, context, t));
  const option = (value: string, icon: IconName, label: string) =>
    new StringSelectMenuOptionBuilder()
      .setValue(value)
      .setEmoji(buttonIcon(icon))
      .setLabel(label)
      .setDefault(value === selected);
  container.addActionRowComponents(
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.beside, message.id, block.id))
        .addOptions(
          option(BESIDE_NOTHING, 'x', t('customMessages.block.besideNothing')),
          option(BESIDE_PICTURE, 'image', t('customMessages.block.besidePictureOption')),
          ...BUTTON_ACTION_TYPES.map((type) => option(`button-${type}`, BUTTON_ACTION_ICONS[type], t(`customMessages.buttonTypes.${type}`))),
        ),
    ),
  );
}

/** The select that takes a picture or button out of a block. */
function removeSelect(message: CustomMessage, block: Block, items: { id: string; label: string }[], placeholder: string) {
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.removeItem, message.id, block.id))
      .setPlaceholder(placeholder)
      .addOptions(items.map((item) => new StringSelectMenuOptionBuilder().setValue(item.id).setLabel(shorten(item.label, DiscordLimits.optionLabelLength)))),
  );
}

/** The page of one block: what's in it, editing it, moving it and taking it out. A block of pictures has pages of its own. */
export function renderBlock(message: CustomMessage, block: Block, context: EditorContext, t: Translate, requestedPage = 0): ResponsePayload {
  const { list, box } = listOf(message, block.id);
  const index = list.findIndex((candidate) => candidate.id === block.id);
  const position = box
    ? t('customMessages.block.positionInBox', { position: index + 1, count: list.length, box: boxPosition(message, box.id), name: message.name })
    : t('customMessages.block.position', { position: index + 1, count: list.length, name: message.name });
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [t('customMessages.block.title', { type: t(`customMessages.blockTypes.${block.type}`), icon: textIcon(BLOCK_ICONS[block.type]) }), position].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  switch (block.type) {
    case 'text':
      textBlockParts(container, message, block, context, t);
      break;
    case 'pictures':
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          t('customMessages.block.picturesCount', { count: block.pictures.length, max: formatNumber(MAX_GALLERY_PICTURES, t) }),
        ),
      );
      {
        // Paged, as each picture takes three components, and a block can have more than fit
        const { page, pages } = clampPage(requestedPage, block.pictures.length, PICTURES_PER_PAGE);
        block.pictures
          .slice(page * PICTURES_PER_PAGE, (page + 1) * PICTURES_PER_PAGE)
          .forEach((picture, index) =>
            container.addSectionComponents(pictureSection(message, block, picture, picture.id, page * PICTURES_PER_PAGE + index + 1, context, t)),
          );
        if (pages > 1) {
          container.addActionRowComponents(
            buildPageRow(page, pages, (kind, target) => id(CUSTOM_MESSAGE_CONFIG_ID.block, message.id, block.id, target, kind), t, {
              goto: false,
              short: true,
            }),
          );
        }
      }
      if (block.pictures.length > 1) {
        container.addActionRowComponents(
          removeSelect(
            message,
            block,
            block.pictures.map((picture, position) => ({ id: picture.id, label: t('customMessages.picture.option', { position: position + 1 }) })),
            t('customMessages.block.removePicture'),
          ),
        );
      }
      break;
    case 'divider':
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`${t('customMessages.divider.line')}\n${subtext(t('customMessages.divider.lineDescription'))}`),
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.line, message.id, block.id))
              .setLabel(t(block.line ? 'state.on' : 'state.off'))
              .setStyle(block.line ? ButtonStyle.Success : ButtonStyle.Secondary),
          ),
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`${t('customMessages.divider.spacing')}\n${subtext(t('customMessages.divider.spacingDescription'))}`),
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.spacing, message.id, block.id))
              .setLabel(t(`customMessages.divider.${block.spacing}`))
              .setEmoji(buttonIcon('refresh-cw'))
              .setStyle(ButtonStyle.Primary),
          ),
      );
      break;
    case 'buttons':
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          t('customMessages.block.buttonsCount', { count: block.buttons.length, max: formatNumber(DiscordLimits.buttonsPerRow, t) }),
        ),
      );
      for (const button of block.buttons) container.addSectionComponents(buttonSection(message, block, button, button.id, context, t));
      if (block.buttons.length < DiscordLimits.buttonsPerRow) {
        container.addActionRowComponents(
          new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.addButton, message.id, block.id))
              .setPlaceholder(t('customMessages.block.addButton'))
              .addOptions(
                BUTTON_ACTION_TYPES.map((type) =>
                  new StringSelectMenuOptionBuilder()
                    .setValue(type)
                    .setEmoji(buttonIcon(BUTTON_ACTION_ICONS[type]))
                    .setLabel(t(`customMessages.buttonTypes.${type}`))
                    .setDescription(t(`customMessages.buttonTypes.${type}Description`)),
                ),
              ),
          ),
        );
      }
      if (block.buttons.length > 1) {
        container.addActionRowComponents(
          removeSelect(
            message,
            block,
            block.buttons.map((button) => ({ id: button.id, label: buttonName(button) })),
            t('customMessages.block.removeButton'),
          ),
        );
      }
      break;
  }

  const actions = [
    new ButtonBuilder()
      .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.moveUp, message.id, block.id))
      .setLabel(t('customMessages.block.moveUp'))
      .setEmoji(buttonIcon('arrow-up'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(index <= 0),
    new ButtonBuilder()
      .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.moveDown, message.id, block.id))
      .setLabel(t('customMessages.block.moveDown'))
      .setEmoji(buttonIcon('arrow-down'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(index >= list.length - 1),
    new ButtonBuilder()
      .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.removeBlock, message.id, block.id))
      .setLabel(t('customMessages.block.remove'))
      .setEmoji(buttonIcon('trash-2'))
      .setStyle(ButtonStyle.Danger),
  ];
  if (block.type === 'pictures' && block.pictures.length < MAX_GALLERY_PICTURES) {
    actions.unshift(
      new ButtonBuilder()
        .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.addPictures, message.id, block.id))
        .setLabel(t('customMessages.block.addPictures'))
        .setEmoji(buttonIcon('plus'))
        .setStyle(ButtonStyle.Success),
    );
  }

  const page = Math.floor(Math.max(0, index) / BLOCKS_PER_PAGE);
  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  const boxes = boxesOf(message.draft);
  if (boxes.length > 0)
    container.addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(placeSelect(message, block, boxes, box, t)));
  container
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(actions))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        backButton(
          box ? id(CUSTOM_MESSAGE_CONFIG_ID.box, message.id, box.id, page) : id(CUSTOM_MESSAGE_CONFIG_ID.open, message.id, page),
          t('customMessages.block.back'),
        ),
      ),
    );
  return quietMessageOf(container);
}

/** The select of where a block is: in the message itself, or in one of its boxes. Choosing one moves it to that list's end. */
function placeSelect(message: CustomMessage, block: Block, boxes: Box[], current: Box | null, t: Translate): StringSelectMenuBuilder {
  const option = (value: string, label: string, icon: IconName) =>
    new StringSelectMenuOptionBuilder()
      .setValue(value)
      .setLabel(label)
      .setEmoji(buttonIcon(icon))
      .setDefault(value === (current?.id ?? OUTSIDE));
  return new StringSelectMenuBuilder()
    .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.place, message.id, block.id))
    .setPlaceholder(t('customMessages.block.place'))
    .addOptions(
      option(OUTSIDE, t('customMessages.block.placeOutside'), 'minus'),
      ...boxes.map((box) => option(box.id, t('customMessages.block.placeBox', { position: boxPosition(message, box.id) }), BOX_ICON)),
    );
}

/** A box's page: its blocks to open, adding one, whether it's hidden, and moving or removing it. */
export function renderBox(message: CustomMessage, box: Box, context: EditorContext, t: Translate, requestedPage = 0): ResponsePayload {
  const index = message.draft.parts.findIndex((part) => part.id === box.id);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          t('customMessages.box.title', { position: index + 1, icon: textIcon(BOX_ICON) }),
          t('customMessages.block.position', { position: index + 1, count: message.draft.parts.length, name: message.name }),
        ].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  addPartList(container, message, box.blocks, (kind, target) => id(CUSTOM_MESSAGE_CONFIG_ID.box, message.id, box.id, target, kind), context, t, requestedPage);

  container
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(addBlockSelect(message, box.id, t)))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${t('customMessages.box.spoiler')}\n${subtext(t('customMessages.box.spoilerDescription'))}`),
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.boxSpoiler, message.id, box.id))
            .setLabel(t(box.spoiler ? 'state.on' : 'state.off'))
            .setStyle(box.spoiler ? ButtonStyle.Success : ButtonStyle.Secondary),
        ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.moveUp, message.id, box.id))
          .setLabel(t('customMessages.block.moveUp'))
          .setEmoji(buttonIcon('arrow-up'))
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(index <= 0),
        new ButtonBuilder()
          .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.moveDown, message.id, box.id))
          .setLabel(t('customMessages.block.moveDown'))
          .setEmoji(buttonIcon('arrow-down'))
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(index >= message.draft.parts.length - 1),
        new ButtonBuilder()
          .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.removeBlock, message.id, box.id))
          .setLabel(t('customMessages.box.remove'))
          .setEmoji(buttonIcon('trash-2'))
          .setStyle(ButtonStyle.Danger),
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        backButton(id(CUSTOM_MESSAGE_CONFIG_ID.open, message.id, Math.floor(Math.max(0, index) / BLOCKS_PER_PAGE)), t('customMessages.block.back')),
      ),
    );
  return quietMessageOf(container);
}

/**
 * The list a block or box is in, shown again on the page where it is: a box's page, or the editor.
 * @param boxId The box it's in or was in, for one that's new or gone: null for the message itself.
 * @param page The page to show, for one that's gone: by default the one it's on, or the last for a new one.
 */
export function renderListOf(
  message: CustomMessage,
  partId: string,
  context: EditorContext,
  t: Translate,
  boxId?: string | null,
  requestedPage?: number,
): ResponsePayload {
  const box = boxId === undefined ? listOf(message, partId).box : boxId ? (boxesOf(message.draft).find((candidate) => candidate.id === boxId) ?? null) : null;
  const page = requestedPage ?? (box ? pageIn(box.blocks, partId) : pageIn(message.draft.parts, partId));
  return box ? renderBox(message, box, context, t, page) : renderEditor(message, context, t, page);
}

/** The page of a list a part is on: the last page for one that isn't there, where new ones show up. */
function pageIn(list: Part[], partId: string): number {
  const index = list.findIndex((part) => part.id === partId);
  return Math.floor((index < 0 ? Math.max(0, list.length - 1) : index) / BLOCKS_PER_PAGE);
}

/** The page of its list a block or box is on, to go back to it. */
export const pageOfBlock = (message: CustomMessage, partId: string) => pageIn(listOf(message, partId).list, partId);

/** The page of a block of pictures that a picture is on, or the last one for none, where new ones show up. */
export function picturePage(block: Block, pictureId?: string): number {
  if (block.type !== 'pictures') return 0;
  const index = pictureId ? block.pictures.findIndex((picture) => picture.id === pictureId) : -1;
  return Math.floor((index < 0 ? Math.max(0, block.pictures.length - 1) : index) / PICTURES_PER_PAGE);
}

/** How a message's status is said in the list. */
function listStatus(message: CustomMessage, t: Translate): string {
  const where = message.channelId ? channelMention(message.channelId) : t('customMessages.list.buttonsOnly');
  const status = !message.published
    ? t('customMessages.editor.status.notPosted')
    : message.channelId && !message.messageId
      ? t('customMessages.editor.status.postGone')
      : hasUnpostedChanges(message)
        ? t('customMessages.editor.status.changes')
        : t('customMessages.editor.status.upToDate');
  return t('customMessages.list.details', { where, status });
}

/** The list of a server's messages, each with a button to edit it, and one to create another. */
export async function renderMessageList(guild: Guild, t: Translate, requestedPage = 0): Promise<ResponsePayload> {
  const messages = await getCustomMessages(guild.id);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          t('customMessages.list.title'),
          t('customMessages.list.count', { count: formatNumber(messages.length, t), max: formatNumber(MAX_CUSTOM_MESSAGES, t) }),
        ].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  const { page, pages } = clampPage(requestedPage, messages.length, MESSAGES_PER_PAGE);
  if (messages.length === 0) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('customMessages.list.none')));
  for (const message of messages.slice(page * MESSAGES_PER_PAGE, (page + 1) * MESSAGES_PER_PAGE)) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${message.name}**\n${subtext(listStatus(message, t))}`))
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(id(CUSTOM_MESSAGE_CONFIG_ID.open, message.id, 0))
            .setLabel(t('customMessages.editor.open'))
            .setEmoji(buttonIcon('pencil'))
            .setStyle(ButtonStyle.Secondary),
        ),
    );
  }
  if (pages > 1)
    container.addActionRowComponents(
      buildPageRow(page, pages, (kind, target) => id(CUSTOM_MESSAGE_CONFIG_ID.list, target, kind), t, { goto: false, short: true }),
    );

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large)).addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(CUSTOM_MESSAGE_CONFIG_ID.create)
        .setLabel(t('customMessages.list.create'))
        .setEmoji(buttonIcon('plus'))
        .setStyle(ButtonStyle.Success)
        .setDisabled(messages.length >= MAX_CUSTOM_MESSAGES),
    ),
  );
  // Channels are listed, which is fine, but keep it quiet like the other lists
  return quietMessageOf(container);
}
