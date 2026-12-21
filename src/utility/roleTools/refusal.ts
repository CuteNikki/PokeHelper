import { type Guild, type GuildMember, roleMention } from 'discord.js';

import type { Translate } from 'utility/i18next';
import { isRoleAboveMember } from 'utility/roles';
import { changeProblem } from 'utility/roleTools/job';
import type { RoleChange } from 'utility/roleTools/targets';
import { roleRefusal } from 'utility/settings';

/**
 * Why a member can't have the bot give or take a role, or null if they can. Like in Discord, they need Manage Roles, and only change roles
 * below their own highest. Also when the server shows the command to others in its settings.
 */
export function changeRefusal(guild: Guild, change: Pick<RoleChange, 'action' | 'roleId'>, member: GuildMember, t: Translate): string | null {
  const { action, roleId } = change;
  const role = roleMention(roleId);
  const problem = changeProblem(guild, change);
  if (problem === 'missing') return t('roleTools.stopped.missing');
  if (problem === 'everyone') return t('roleTools.everyone');
  if (action === 'give') return roleRefusal(guild, roleId, member, t);

  if (!member.permissions.has('ManageRoles')) return t('roleTools.needManageRoles');
  if (isRoleAboveMember(member, roleId)) return t('settings.role.aboveYou', { role });
  return problem ? t('roleTools.take.refused', { role, reason: t(`settings.role.${problem as Exclude<typeof problem, 'refused'>}`) }) : null;
}
