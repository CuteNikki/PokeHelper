import { MessageFlags } from 'discord.js';

import { Button } from 'classes/base/button';

import { getJoinRoles } from 'database/welcome';

import { WELCOME_CUSTOM_ID } from 'settings/welcome';

import { buildConfirmation } from 'utility/confirm';
import { getTranslate } from 'utility/i18next';
import { createResponse, sendError } from 'utility/response';
import { canGiveRole } from 'utility/roles';
import { findMissingJoinRoles, isGivingJoinRolesToEveryone } from 'utility/welcome/joinRoles';

/** Give to Members Already Here under the join roles: asks before giving the join roles to everyone who doesn't have them. */
export default new Button({
  customId: WELCOME_CUSTOM_ID.giveRoles,
  permissions: ['ManageGuild', 'ManageRoles'],
  async execute(interaction) {
    const t = getTranslate(interaction.locale);
    if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));

    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
    if (isGivingJoinRolesToEveryone(interaction.guildId)) return interaction.editReply(createResponse(t('welcome.giveRoles.running'), 'info'));
    const joinRoles = await getJoinRoles(interaction.guildId);
    if (!joinRoles.enabled) return interaction.editReply(createResponse(t('welcome.giveRoles.off'), 'info'));
    const roleIds = [...joinRoles.memberRoleIds, ...joinRoles.botRoleIds];
    if (roleIds.length === 0) return interaction.editReply(createResponse(t('welcome.giveRoles.noRoles'), 'info'));
    // Otherwise everyone would seem to have them, as roles that can't be given are skipped
    if (!roleIds.some((roleId) => canGiveRole(interaction.guild, roleId))) {
      return interaction.editReply(createResponse(t('welcome.giveRoles.cantGive'), 'error'));
    }

    const missing = await findMissingJoinRoles(interaction.guild);
    if (missing.length === 0) return interaction.editReply(createResponse(t('welcome.giveRoles.nobody'), 'info'));
    return interaction.editReply(
      buildConfirmation('welcome-give-roles', {
        question: t('welcome.giveRoles.confirm', { count: missing.length }),
        confirm: t('welcome.giveRoles.confirmButton'),
        cancel: t('welcome.giveRoles.cancelButton'),
      }),
    );
  },
});
