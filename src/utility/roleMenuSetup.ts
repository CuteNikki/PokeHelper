import { type Guild, MessageFlags, type ModalSubmitInteraction } from 'discord.js';

import { countRoleMenus, createRoleMenu, getRoleMenu, isMessageTaken, type RoleMenu } from 'database/roleMenu';

import { getRoleMenuSettings, MAX_NAME_LENGTH, ROLE_MENU_CUSTOM_ID } from 'settings/roleMenu';

import { parseMessageLink } from 'utility/discord';
import { formatNumber } from 'utility/duration';
import { getTranslate, type Translate } from 'utility/i18next';
import { buildTextModal } from 'utility/modal';
import { createResponse, sendError, sendResponse } from 'utility/response';
import { describeTargetProblem, MAX_ROLE_MENUS, moveReactionMenu, reactionTargetProblem, syncRoleMenuMessage } from 'utility/roleMenu';
import { settingsContext } from 'utility/settings';

const NAME_INPUT_ID = 'name';
const LINK_INPUT_ID = 'link';
/** Long enough for any message link, also of the test versions of Discord. */
const MAX_LINK_LENGTH = 120;

/** Why the server can't have another menu, or null if it can. */
async function menuLimitProblem(guildId: string, t: Translate): Promise<string | null> {
  return (await countRoleMenus(guildId)) >= MAX_ROLE_MENUS ? t('roleMenu.create.maximum', { max: formatNumber(MAX_ROLE_MENUS, t) }) : null;
}

/** Create a reaction menu on a message, which the bot reacts to once the menu has roles. Returns why it can't, or the menu. */
export async function createReactionMenu(
  guild: Guild,
  name: string,
  channelId: string,
  messageId: string,
  t: Translate,
): Promise<{ error: string } | { menu: RoleMenu }> {
  const limit = await menuLimitProblem(guild.id, t);
  if (limit) return { error: limit };
  const problem = await reactionTargetProblem(guild, channelId, messageId);
  if (problem) return { error: describeTargetProblem(problem, t) };
  try {
    return { menu: await createRoleMenu(guild.id, name, { channelId, messageId }) };
  } catch (error) {
    // Someone set up a menu on it after it was checked
    if (isMessageTaken(error)) return { error: t('roleMenu.target.taken') };
    throw error;
  }
}

/** Create a reaction menu on a message link, like from {@link createReactionMenu}, or say why it can't. */
export async function createReactionMenuFromLink(guild: Guild, name: string, link: string, t: Translate) {
  const target = parseMessageLink(link);
  if (target?.guildId !== guild.id) return { error: t('roleMenu.target.invalidLink') };
  return createReactionMenu(guild, name, target.channelId, target.messageId, t);
}

/** The popup asking for the name of a new reaction menu on a message, picked from its Apps menu. */
export const buildNewReactionMenuModal = (channelId: string, messageId: string, t: Translate) =>
  buildTextModal({
    customId: `${ROLE_MENU_CUSTOM_ID.newOnMessage}${channelId}:${messageId}`,
    title: t('roleMenu.create.modalTitle'),
    label: t('roleMenu.settings.name.label'),
    placeholder: t('roleMenu.create.namePlaceholder'),
    inputId: NAME_INPUT_ID,
    maxLength: MAX_NAME_LENGTH,
  });

/** Create the reaction menu named in the popup, and show its settings, where its roles are added. */
export async function handleNewReactionMenuModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  if (!interaction.memberPermissions.has('ManageGuild')) {
    return sendError(interaction, t('system.modal.permissions', { permissions: t('permission.ManageGuild') }));
  }

  // Checking the message and creating the menu takes a few requests
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const [channelId = '', messageId = ''] = interaction.customId.slice(ROLE_MENU_CUSTOM_ID.newOnMessage.length).split(':');
  const name = interaction.fields.getTextInputValue(NAME_INPUT_ID).trim();
  const result = await createReactionMenu(interaction.guild, name, channelId, messageId, t);
  if ('error' in result) return sendResponse(interaction, createResponse(result.error, 'error'), { ephemeral: true });
  return sendResponse(interaction, await getRoleMenuSettings(result.menu.id).render(settingsContext(interaction), t), { ephemeral: true });
}

/** The popup asking for the link of the message to move a reaction menu to. */
export const buildMoveReactionMenuModal = (menuId: string, t: Translate) =>
  buildTextModal({
    customId: `${ROLE_MENU_CUSTOM_ID.moveTo}${menuId}`,
    title: t('roleMenu.move.modalTitle'),
    label: t('roleMenu.move.label'),
    placeholder: t('roleMenu.move.placeholder'),
    inputId: LINK_INPUT_ID,
    maxLength: MAX_LINK_LENGTH,
  });

/** Move a reaction menu to the message whose link was typed into the popup, and show its settings again. */
export async function handleMoveReactionMenuModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild() || !interaction.isFromMessage()) return sendError(interaction, t('system.outdated'));
  if (!interaction.memberPermissions.has('ManageGuild')) {
    return sendError(interaction, t('system.modal.permissions', { permissions: t('permission.ManageGuild') }));
  }

  await interaction.deferUpdate();
  const menu = await getRoleMenu(interaction.customId.slice(ROLE_MENU_CUSTOM_ID.moveTo.length));
  if (menu?.guildId !== interaction.guildId || menu.style !== 'reactions') return interaction.editReply(createResponse(t('roleMenu.notFound'), 'error'));

  const target = parseMessageLink(interaction.fields.getTextInputValue(LINK_INPUT_ID));
  if (target?.guildId !== interaction.guildId) return sendError(interaction, t('roleMenu.target.invalidLink'));
  const problem = await reactionTargetProblem(interaction.guild, target.channelId, target.messageId, menu);
  if (problem) return sendError(interaction, describeTargetProblem(problem, t));

  try {
    if (target.messageId === menu.messageId) await syncRoleMenuMessage(interaction.guild, menu.id);
    else await moveReactionMenu(interaction.guild, menu.id, target.channelId, target.messageId);
  } catch (error) {
    // Someone set up a menu on it after it was checked
    if (isMessageTaken(error)) return sendError(interaction, t('roleMenu.target.taken'));
    throw error;
  }
  return interaction.editReply(await getRoleMenuSettings(menu.id).render(settingsContext(interaction), t));
}
