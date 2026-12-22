import { MessageFlags, roleMention } from 'discord.js';

import { welcomeButtonsOf } from 'api/content';
import type { SlotContent } from 'api/types';
import { Button } from 'classes/base/button';

import { getGuildBirthdayConfiguration } from 'database/birthday';
import { getCustomMessage } from 'database/customMessages';
import { getGuildLevelingConfiguration } from 'database/leveling';
import { getRounds } from 'database/levelingRounds';
import { getRoleMenu } from 'database/roleMenu';
import { getTag } from 'database/tags';
import { getTicketPanel, getTicketType } from 'database/tickets';
import { getWelcomeMessage } from 'database/welcome';

import { BIRTHDAY_MESSAGE_ID, birthdayMessageOf } from 'utility/birthday/message';
import { fetchMember } from 'utility/discord';
import { getTranslate } from 'utility/i18next';
import { LEVEL_UP, levelingMessageKey, levelingMessageOf } from 'utility/leveling/messages';
import { findRound, roundKind } from 'utility/leveling/rounds';
import { logger } from 'utility/logger';
import { CUSTOM_BUTTON_PREFIX, parseCustomButtonId } from 'utility/messages/build';
import { buttonsOf, isEmptyContent } from 'utility/messages/content';
import { buildVersion } from 'utility/messages/manage';
import { createResponse } from 'utility/response';
import { rolePicks } from 'utility/roleMenu';
import { ROLE_MENU_MESSAGE_ID, roleMenuContentOf } from 'utility/roleMenuContent';
import { canGiveRole } from 'utility/roles';
import { TAG_MESSAGE_ID } from 'utility/tags';
import { panelContentOf, TICKET_MESSAGE_ID, ticketContentOf } from 'utility/tickets/content';
import { isWelcomeKind } from 'utility/welcome/message';

/** What a welcome message, an announcement of leveling or a birthday, a message around tickets, a role menu or a tag has now, or null if it's gone. Undefined if the ID is a custom message's. */
async function findContent(guildId: string, messageId: string): Promise<SlotContent | null | undefined> {
  if (isWelcomeKind(messageId)) return (await getWelcomeMessage(guildId, messageId))?.content ?? null;
  if (messageId === BIRTHDAY_MESSAGE_ID) {
    const config = await getGuildBirthdayConfiguration(guildId);
    return config && birthdayMessageOf(config).content;
  }
  const levelingKey = levelingMessageKey(messageId);
  if (levelingKey === LEVEL_UP) {
    const config = await getGuildLevelingConfiguration(guildId);
    return config && levelingMessageOf(config.levelUpMessage, 'levelUp').content;
  }
  if (levelingKey) {
    const round = findRound(await getRounds(guildId), levelingKey);
    return round ? levelingMessageOf(round.message, roundKind(round)).content : null;
  }
  if (messageId.startsWith(TICKET_MESSAGE_ID.panel)) {
    const panel = await getTicketPanel(messageId.slice(TICKET_MESSAGE_ID.panel.length));
    return panel?.guildId === guildId ? panelContentOf(panel) : null;
  }
  if (messageId.startsWith(TICKET_MESSAGE_ID.type)) {
    const type = await getTicketType(messageId.slice(TICKET_MESSAGE_ID.type.length));
    return type?.guildId === guildId ? ticketContentOf(type) : null;
  }
  if (messageId.startsWith(TAG_MESSAGE_ID)) {
    const tag = await getTag(messageId.slice(TAG_MESSAGE_ID.length));
    return tag?.guildId === guildId ? tag.content : null;
  }
  if (messageId.startsWith(ROLE_MENU_MESSAGE_ID)) {
    const menu = await getRoleMenu(messageId.slice(ROLE_MENU_MESSAGE_ID.length));
    return menu?.guildId === guildId ? roleMenuContentOf(menu) : null;
  }
  return undefined;
}

/** The button that was pressed, as the message it's on has it now. */
async function findButton(guildId: string, customId: string) {
  const parsed = parseCustomButtonId(customId);
  if (!parsed) return null;
  const { messageId, buttonId, draft } = parsed;
  const found = await findContent(guildId, messageId);
  if (found !== undefined) {
    // Buttons beside a text too, which the dashboard can make
    const buttons = found ? welcomeButtonsOf(found) : [];
    return { button: buttons.find((candidate) => candidate.id === buttonId), draft };
  }
  const message = await getCustomMessage(messageId);
  const content = message?.guildId === guildId ? (draft ? message.draft : message.published) : null;
  return { button: content ? buttonsOf(content).find((candidate) => candidate.id === buttonId) : undefined, draft };
}

/**
 * The buttons on custom messages, and on welcome messages, the announcements of leveling and birthdays, the messages around tickets and role menus: one that shows another message only to whoever presses it, or one that gives or takes a role.
 * They do what the posted version says, or the draft on a preview of it, which only staff see.
 */
export default new Button({
  customId: CUSTOM_BUTTON_PREFIX,
  includesCustomId: true,
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
    // Role mentions in the replies mustn't ping everyone who has the role
    const reply = (content: string, kind: 'success' | 'error') => interaction.editReply({ ...createResponse(content, kind), allowedMentions: { parse: [] } });

    const pressed = await findButton(interaction.guildId, interaction.customId);
    if (!pressed?.button) return reply(t('customMessages.press.outdated'), 'error');
    const { action } = pressed.button;

    if (action.type === 'message') {
      const target = await getCustomMessage(action.messageId);
      const version = target?.guildId === interaction.guildId ? (pressed.draft ? target.draft : target.published) : null;
      if (!target || !version || isEmptyContent(version)) return reply(t('customMessages.press.messageGone'), 'error');
      return interaction.editReply(await buildVersion(interaction.guild, target, version, pressed.draft));
    }
    if (action.type !== 'role') return reply(t('customMessages.press.outdated'), 'error');

    // The role or the bot's own roles may have changed since the button was set up
    const { roleId, mode } = action;
    if (!canGiveRole(interaction.guild, roleId)) return reply(t('roleMenu.select.cantAssign', { role: roleMention(roleId) }), 'error');

    // One at a time per member, together with role menus, as they work on the same roles
    return rolePicks.run(`${interaction.guildId}:${interaction.user.id}`, async () => {
      try {
        const member = await fetchMember(interaction.guild, interaction.user.id);
        if (!member) throw new Error(`Couldn't fetch ${interaction.user.id} to update their roles`);
        const has = member.roles.cache.has(roleId);

        if (has && mode === 'give') return reply(t('customMessages.press.alreadyHas', { role: roleMention(roleId) }), 'success');
        if (!has && mode === 'take') return reply(t('customMessages.press.doesntHave', { role: roleMention(roleId) }), 'success');
        if (has) {
          await member.roles.remove(roleId);
          return reply(t('roleMenu.select.removed', { role: roleMention(roleId) }), 'success');
        }
        await member.roles.add(roleId);
        return reply(t('roleMenu.select.assigned', { role: roleMention(roleId) }), 'success');
      } catch (error) {
        logger.error(error, `Failed to update the role ${roleId} of ${interaction.user.id} from a custom message in guild ${interaction.guildId}`);
        return reply(t('roleMenu.select.error'), 'error');
      }
    });
  },
});
