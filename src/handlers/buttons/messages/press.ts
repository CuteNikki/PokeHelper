import { MessageFlags, roleMention } from 'discord.js';

import { Button } from 'classes/base/button';

import { getCustomMessage } from 'database/customMessages';

import { fetchMember } from 'utility/discord';
import { getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { CUSTOM_BUTTON_PREFIX, parseCustomButtonId } from 'utility/messages/build';
import { buttonsOf, isEmptyContent } from 'utility/messages/content';
import { buildVersion } from 'utility/messages/manage';
import { createResponse } from 'utility/response';
import { rolePicks } from 'utility/roleMenu';
import { canGiveRole } from 'utility/roles';

/**
 * The buttons on custom messages: one that shows another message only to whoever presses it, or one that gives or takes a role.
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

    const parsed = parseCustomButtonId(interaction.customId);
    const message = parsed ? await getCustomMessage(parsed.messageId) : null;
    const content = message?.guildId === interaction.guildId ? (parsed!.draft ? message.draft : message.published) : null;
    const button = content && buttonsOf(content).find((candidate) => candidate.id === parsed!.buttonId);
    if (!message || !button) return reply(t('customMessages.press.outdated'), 'error');
    const action = button.action;

    if (action.type === 'message') {
      const target = await getCustomMessage(action.messageId);
      const version = target?.guildId === interaction.guildId ? (parsed!.draft ? target.draft : target.published) : null;
      if (!target || !version || isEmptyContent(version)) return reply(t('customMessages.press.messageGone'), 'error');
      return interaction.editReply(await buildVersion(target, version, parsed!.draft));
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
