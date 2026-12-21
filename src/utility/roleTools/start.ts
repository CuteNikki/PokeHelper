import type { Guild } from 'discord.js';

import { recordChange } from 'utility/history';
import { getTranslate } from 'utility/i18next';
import { type RoleJob, startJob } from 'utility/roleTools/job';
import type { RoleChange } from 'utility/roleTools/targets';
import { reportJob } from 'utility/roleTools/view';

/**
 * Start changing the members' roles, note it in the server's history, and tell whoever started it how it went once it's over, unless they
 * saw it. Check `getRunningJob` first.
 * @param locale The language of whoever started it.
 */
export function startChange(guild: Guild, change: RoleChange, memberIds: string[], user: { id: string; username: string }, locale: string): RoleJob {
  const job = startJob(guild, change, memberIds, user);
  const label = (language: string) => getTranslate(language)(`roleTools.${change.action}.history`);
  recordChange({
    guildId: guild.id,
    area: 'role-tools',
    action: 'started',
    item: guild.roles.cache.get(change.roleId)?.name ?? null,
    fields: [{ key: change.action, label: { en: label('en'), de: label('de') }, before: { kind: 'none' }, after: { kind: 'number', value: memberIds.length } }],
  });
  void reportJob(job, guild, locale);
  return job;
}
