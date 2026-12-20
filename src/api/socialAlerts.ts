import { ChannelType } from 'discord.js';

import type { Access } from 'api/access';
import { blockedChannels, checkChannelFor, checkKnownRoles } from 'api/checks';
import { asBoolean, asFields, asOneOf, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import type { SocialAlertSettings, SocialAlertsAnswer, SocialAlertsPageSettings } from 'api/types';

import { isUniqueViolation } from 'database/errors';
import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { ensureGuild } from 'database/guild';
import { createSocialAlert, deleteSocialAlert, getSocialAlerts, updateSocialAlert, type SocialAlert } from 'database/socialAlerts';

import { guildTranslate } from 'utility/i18next';
import { ALERT_PERMISSIONS, ALERT_PLATFORMS, defaultAlertMessage, MAX_ALERT_MESSAGE_LENGTH, MAX_SOCIAL_ALERTS, MAX_SOURCE_LENGTH } from 'utility/socialAlerts';
import { fetchItems, resolveSource, sourceUrl, type FeedItem } from 'utility/socialAlerts/sources';

/** The longest ID of an alert, which is made up by the page for new ones. */
const MAX_ID_LENGTH = 40;
const ALERT_CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const asAlerts = asUniqueList(
  (value): SocialAlertSettings => {
    const sent = asFields(value);
    const message = asText(MAX_ALERT_MESSAGE_LENGTH)(sent.message).trim();
    const source = asText(MAX_SOURCE_LENGTH)(sent.source).trim();
    if (!message || !source) throw new ApiError('invalid');
    return {
      id: asText(MAX_ID_LENGTH)(sent.id),
      isNew: asBoolean(sent.isNew),
      platform: asOneOf(ALERT_PLATFORMS)(sent.platform),
      source,
      label: asText(MAX_SOURCE_LENGTH)(sent.label),
      channelId: asSnowflake(sent.channelId),
      roleId: orNull(asSnowflake)(sent.roleId),
      message,
      enabled: asBoolean(sent.enabled),
    };
  },
  MAX_SOCIAL_ALERTS,
  ({ id }) => id,
);

const asAlertSettings = (value: unknown): SocialAlertsPageSettings => {
  const sent = asFields(value);
  return { enabled: asBoolean(sent.enabled), alerts: asAlerts(sent.alerts) };
};

interface Saved {
  enabled: boolean;
  rows: SocialAlert[];
}

const sameSource = (a: Pick<SocialAlertSettings, 'platform' | 'source'>, b: Pick<SocialAlertSettings, 'platform' | 'source'>) =>
  a.platform === b.platform && a.source === b.source;

const page = createSettingsPage<Saved, SocialAlertsPageSettings>({
  async load(guildId) {
    const [{ socialAlertsEnabled }, rows] = await Promise.all([getFeatureSwitches(guildId), getSocialAlerts(guildId)]);
    return { enabled: socialAlertsEnabled, rows };
  },
  settingsOf: ({ enabled, rows }) => ({
    enabled,
    alerts: rows.map(({ id, platform, source, label, channelId, roleId, message, enabled }) => ({
      id,
      isNew: false,
      platform,
      source,
      label,
      channelId,
      roleId,
      message,
      enabled,
    })),
  }),
  asSettings: asAlertSettings,
  check({ guild }, { alerts }, current) {
    for (const alert of alerts) {
      const before = current.alerts.find((entry) => entry.id === alert.id);
      // What a saved one follows stays as it is, as what it saw is about that
      if (alert.isNew === Boolean(before) || (before && !sameSource(alert, before))) throw new ApiError('invalid');
      checkChannelFor(guild, alert.channelId, before?.channelId ?? null, ALERT_CHANNEL_TYPES, ALERT_PERMISSIONS);
      checkKnownRoles(guild, alert.roleId ? [alert.roleId] : [], before?.roleId ? [before.roleId] : []);
    }
  },
  // New ones are looked up, which turns what was typed into what's followed
  async resolve(_access, settings) {
    const alerts: SocialAlertSettings[] = [];
    for (const alert of settings.alerts) {
      if (!alert.isNew) {
        alerts.push(alert);
        continue;
      }
      const resolved = await resolveSource(alert.platform, alert.source);
      if (!resolved) throw new ApiError('alertSource');
      const followed = { ...alert, ...resolved };
      if (alerts.some((other) => sameSource(other, followed))) throw new ApiError('alertTaken');
      alerts.push(followed);
    }
    return { ...settings, alerts };
  },
  async save(guildId, { enabled, alerts }, saved) {
    await ensureGuild(guildId);
    for (const row of saved.rows.filter((row) => !alerts.some((entry) => entry.id === row.id))) await deleteSocialAlert(row.id);

    for (const { id, isNew, platform, source, label, channelId, roleId, message, enabled: isOn } of alerts) {
      if (isNew) {
        // What's out already is seen, so only what comes after is posted
        const items = await fetchItems(platform, source).catch((): FeedItem[] => []);
        try {
          await createSocialAlert(guildId, { platform, source, label, channelId, roleId, message, seen: items.map((item) => item.id) });
        } catch (error) {
          if (isUniqueViolation(error)) throw new ApiError('alertTaken');
          throw error;
        }
        continue;
      }
      const before = saved.rows.find((row) => row.id === id);
      if (before && (before.channelId !== channelId || before.roleId !== roleId || before.message !== message || before.enabled !== isOn))
        await updateSocialAlert(id, { channelId, roleId, message, enabled: isOn });
    }

    if (enabled !== saved.enabled) await setFeatureSwitch(guildId, 'socialAlertsEnabled', enabled);
    return true;
  },
});

function withServer({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): SocialAlertsAnswer {
  const t = guildTranslate(guild);
  return {
    ...saved,
    limits: { alerts: MAX_SOCIAL_ALERTS, message: MAX_ALERT_MESSAGE_LENGTH, source: MAX_SOURCE_LENGTH },
    defaults: Object.fromEntries(ALERT_PLATFORMS.map((platform) => [platform, defaultAlertMessage(platform, t)])) as SocialAlertsAnswer['defaults'],
    links: Object.fromEntries(saved.settings.alerts.map(({ id, platform, source }) => [id, sourceUrl(platform, source)])),
    blockedChannels: blockedChannels(guild, ALERT_CHANNEL_TYPES, ALERT_PERMISSIONS),
  };
}

export const getSocialAlertsPage = async (access: Access) => withServer(access, await page.get(access));
export const saveSocialAlertsPage = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
