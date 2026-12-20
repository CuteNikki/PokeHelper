import { prisma } from 'database/index';

import type { AlertPlatform, SocialAlert } from 'generated/prisma/client';

import { recordChange } from 'utility/history';

export type { AlertPlatform, SocialAlert };

export const getSocialAlert = async (id: string) => prisma.socialAlert.findUnique({ where: { id } });

/** A server's alerts, in the order they were made. */
export const getSocialAlerts = async (guildId: string) => prisma.socialAlert.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } });

export const countSocialAlerts = async (guildId: string) => prisma.socialAlert.count({ where: { guildId } });

/** The alerts that are on, of servers that have them on, for the job that checks them. */
export const getActiveSocialAlerts = async () =>
  prisma.socialAlert.findMany({ where: { enabled: true, guild: { socialAlertsEnabled: true } }, orderBy: { createdAt: 'asc' } });

/** Make an alert, with what's out already seen. Throws a unique violation when the server follows that source already. */
export async function createSocialAlert(
  guildId: string,
  data: Pick<SocialAlert, 'platform' | 'source' | 'label' | 'channelId' | 'roleId' | 'message' | 'seen'>,
) {
  const alert = await prisma.socialAlert.create({ data: { ...data, guildId, checkedAt: new Date() } });
  recordChange({ guildId, area: 'social-alerts', action: 'created', item: data.label });
  return alert;
}

export const updateSocialAlert = async (id: string, data: Partial<Pick<SocialAlert, 'channelId' | 'roleId' | 'message' | 'enabled'>>) =>
  prisma.socialAlert.update({ where: { id }, data });

/** Note what an alert has seen now, after it posted what was new. */
export const markSeen = async (id: string, seen: string[]) => prisma.socialAlert.update({ where: { id }, data: { seen, checkedAt: new Date() } });

export async function deleteSocialAlert(id: string) {
  const alert = await prisma.socialAlert.delete({ where: { id } });
  recordChange({ guildId: alert.guildId, area: 'social-alerts', action: 'deleted', item: alert.label });
  return alert;
}
