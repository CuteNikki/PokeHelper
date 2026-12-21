import { Button } from 'classes/base/button';

import { getTranslate } from 'utility/i18next';
import { loadAllMembers } from 'utility/members';
import { createResponse, sendError } from 'utility/response';
import { cancelJob, getJob, getRunningJob, startJob } from 'utility/roleTools/job';
import { changeRefusal } from 'utility/roleTools/refusal';
import { findMembers, parseRoleToolsId, ROLE_TOOLS_PREFIX } from 'utility/roleTools/targets';
import { renderJob, reportJob, watchJob } from 'utility/roleTools/view';

/** The buttons of /role give and /role take: start it or not, and cancel or look at one that's running. */
export default new Button({
  customId: ROLE_TOOLS_PREFIX,
  includesCustomId: true,
  permissions: ['ManageRoles'],
  async execute(interaction) {
    const t = getTranslate(interaction.locale);
    const button = parseRoleToolsId(interaction.customId);
    if (!button || !interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
    const { guild } = interaction;

    await interaction.deferUpdate();
    if (button.kind === 'back') return interaction.editReply(createResponse(t('roleTools.backedOut'), 'info'));

    if (button.kind === 'start') {
      const { change } = button;
      // Checked again, as roles and members can change while the question is open
      const refusal = changeRefusal(guild, change, interaction.member, t);
      if (refusal) return interaction.editReply(createResponse(refusal, 'error'));
      if (!(await loadAllMembers(guild))) return interaction.editReply(createResponse(t('roleTools.notLoaded'), 'error'));
      // After loading, so nothing can start in between
      const running = getRunningJob(guild.id);
      if (running) return interaction.editReply(renderJob(running, t, true));
      const members = findMembers(guild, change);
      if (members.length === 0) return interaction.editReply(createResponse(t(`roleTools.${change.action}.nobody`), 'info'));

      const job = startJob(guild, change, members, interaction.user);
      void reportJob(job, guild, interaction.locale);
      return watchJob(interaction, job, t);
    }

    const job = getJob(guild.id, button.jobId);
    if (!job) return interaction.editReply(createResponse(t('roleTools.gone'), 'info'));
    if (button.kind === 'cancel') cancelJob(job);
    return watchJob(interaction, job, t);
  },
});
