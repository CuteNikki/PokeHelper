import { createHash } from 'node:crypto';

import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { blockedPostChannels, checkKnownRoles, checkOpenChannel } from 'api/checks';
import { asBoolean, asFields, asOneOf, asSlotContentInput, asSnowflake, asText, mapTexts, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { checkedSlotContent } from 'api/slots';
import type { SlotContent, SocialAlertAnswer, SocialAlertCreateAnswer, SocialAlertSettings, SocialAlertsAnswer } from 'api/types';
import { customMessagesOf } from 'api/welcome';

import { isUniqueViolation } from 'database/errors';
import { getFeatureSwitches } from 'database/features';
import { ensureGuild } from 'database/guild';
import {
  countSocialAlerts,
  createSocialAlert,
  deleteSocialAlert,
  getSocialAlert,
  getSocialAlerts,
  updateSocialAlert,
  type SocialAlert,
} from 'database/socialAlerts';

import { alertName } from 'settings/socialAlerts';

import { RecentCache } from 'utility/cache';
import { DiscordLimits } from 'utility/discordLimits';
import { MINUTE, SECOND } from 'utility/duration';
import { guildTranslate, type Translate } from 'utility/i18next';
import { ALERT_PERMISSIONS, ALERT_POSTS, alertPlatforms, itemsOutNow, MAX_SOCIAL_ALERTS, MAX_SOURCE_LENGTH } from 'utility/socialAlerts';
import {
  ALERT_COLORS,
  ALERT_TEXT_ID,
  alertContentOf,
  alertDefaultTexts,
  type AlertMessageKind,
  alertValues,
  defaultAlertContent,
  hasStreams,
} from 'utility/socialAlerts/message';
import { fetchItems, type FeedItem, resolveSource, sourceUrl } from 'utility/socialAlerts/sources';
import { mentionsToNames } from 'utility/welcome/mentions';
import { placeholderValues } from 'utility/welcome/message';
import { filledPlaceholders, isServerPlaceholder, type PlaceholderValues } from 'utility/welcome/placeholders';

const asContent = asSlotContentInput({ slots: [], defaultTexts: Object.values(ALERT_TEXT_ID), hasMember: true });

/** Only by what can be changed on the page. */
const versionOf = ({ enabled, channelId, roleId, posts, message, liveMessage }: SocialAlert) =>
  createHash('sha256')
    .update(JSON.stringify([enabled, channelId, roleId, posts, message, liveMessage]))
    .digest('hex');

export async function getSocialAlertList({ guild }: Access): Promise<SocialAlertsAnswer> {
  const [alerts, { socialAlertsEnabled }] = await Promise.all([getSocialAlerts(guild.id), getFeatureSwitches(guild.id)]);
  return {
    enabled: socialAlertsEnabled,
    alerts: alerts.map((alert) => ({
      id: alert.id,
      platform: alert.platform,
      label: alert.label,
      channelId: alert.channelId,
      enabled: alert.enabled,
      link: sourceUrl(alert),
    })),
    platforms: alertPlatforms(),
    limits: { alerts: MAX_SOCIAL_ALERTS, source: MAX_SOURCE_LENGTH },
    blockedChannels: blockedPostChannels(guild, ALERT_PERMISSIONS),
  };
}

/** Follow something new: what was typed is looked up, and what's out already counts as seen. Its messages start as the defaults. */
export async function createSocialAlertHere({ guild }: Access, body: unknown): Promise<SocialAlertCreateAnswer> {
  const input = asFields(body);
  const platform = asOneOf(alertPlatforms())(input.platform);
  const typed = asText(MAX_SOURCE_LENGTH)(input.source).trim();
  const channelId = asSnowflake(input.channelId);
  if (!typed) throw new ApiError('invalid');
  checkOpenChannel(guild, channelId, null, ALERT_PERMISSIONS);
  await ensureGuild(guild.id);
  if ((await countSocialAlerts(guild.id)) >= MAX_SOCIAL_ALERTS) throw new ApiError('limit');

  const resolved = await resolveSource(platform, typed);
  if (!resolved) throw new ApiError('alertSource');
  const items = await itemsOutNow(platform, resolved.source);
  try {
    const { id } = await createSocialAlert(guild.id, { ...resolved, platform, channelId, roleId: null, seen: items.map((item) => item.id) });
    return { id };
  } catch (error) {
    throw isUniqueViolation(error) ? new ApiError('alertTaken') : error;
  }
}

/** The server's alert with that ID. */
async function load(guild: Guild, alertId: string): Promise<SocialAlert> {
  const alert = await getSocialAlert(alertId);
  if (alert?.guildId !== guild.id) throw new ApiError('gone');
  return alert;
}

/** What sources had lately, as the page asks each time it's opened or saved and only shows it as an example. */
const recentItems = new RecentCache<FeedItem[]>(200, 10 * MINUTE);
/** The longest the page waits for a source, in milliseconds. What it answers later is there the next time. */
const EXAMPLE_WAIT = 2 * SECOND;

async function itemsForExample({ platform, source }: SocialAlert): Promise<FeedItem[]> {
  const items = recentItems.get(`${platform}:${source}`, () => fetchItems(platform, source, () => false)).catch((): FeedItem[] => []);
  return Promise.race([items, Bun.sleep(EXAMPLE_WAIT).then((): FeedItem[] => [])]);
}

/** Something to show the messages with: the newest of each kind the source has, or made up when it can't be read now. */
async function examples(alert: SocialAlert, t: Translate): Promise<Record<AlertMessageKind, FeedItem>> {
  const items = await itemsForExample(alert);
  const madeUp: FeedItem = {
    id: 'example',
    kind: alert.platform === 'kick' ? 'stream' : 'video',
    title: t(alert.platform === 'kick' ? 'socialAlerts.example.stream' : 'socialAlerts.example.title'),
    url: sourceUrl(alert),
    author: alert.label,
    thumbnail: null,
    game: alert.platform === 'twitch' || alert.platform === 'kick' ? t('socialAlerts.example.game') : null,
  };
  const newest = items.find((item) => item.kind !== 'stream') ?? items[0] ?? madeUp;
  const stream = items.find((item) => item.kind === 'stream') ?? { ...newest, kind: 'stream' as const, game: newest.game ?? madeUp.game };
  return { message: newest, live: stream };
}

/** Only the placeholders about the server and about what's posted, as a post isn't for anyone in particular. */
const alertPlaceholders = (values: PlaceholderValues, t: Translate) =>
  Object.fromEntries(Object.entries(filledPlaceholders(values, t)).filter(([name]) => name.startsWith('alert.') || isServerPlaceholder(name)));

const defaultsOf = (alert: SocialAlert, kind: AlertMessageKind, t: Translate) => ({
  content: defaultAlertContent(alert.platform, kind, t),
  texts: alertDefaultTexts(alert.platform, kind, t),
  color: ALERT_COLORS[alert.platform],
});

export async function getSocialAlertPage({ guild, member }: Access, alertId: string): Promise<SocialAlertAnswer> {
  const t = guildTranslate(guild);
  const alert = await load(guild, alertId);
  const [customMessages, values, shown] = await Promise.all([customMessagesOf(guild), placeholderValues(member, []), examples(alert, t)]);
  const withStreams = hasStreams(alert.platform);
  const placeholdersFor = (kind: AlertMessageKind) => alertPlaceholders({ ...values, alert: alertValues(alert, shown[kind], t) }, t);
  const contentOf = (kind: AlertMessageKind) => mapTexts(alertContentOf(alert, kind, t), mentionsToNames, guild);
  return {
    id: alert.id,
    shownName: alertName(alert, t),
    platform: alert.platform,
    label: alert.label,
    link: sourceUrl(alert),
    settings: {
      enabled: alert.enabled,
      channelId: alert.channelId,
      roleId: alert.roleId,
      posts: alert.posts,
      message: contentOf('message'),
      liveMessage: withStreams ? contentOf('live') : null,
    },
    version: versionOf(alert),
    placeholders: { message: placeholdersFor('message'), live: withStreams ? placeholdersFor('live') : null },
    customMessages,
    now: values.now,
    defaults: { message: defaultsOf(alert, 'message', t), live: withStreams ? defaultsOf(alert, 'live', t) : null },
    blockedChannels: blockedPostChannels(guild, ALERT_PERMISSIONS),
  };
}

function asAlertSettings(value: unknown, withStreams: boolean): SocialAlertSettings {
  const sent = asFields(value);
  return {
    enabled: asBoolean(sent.enabled),
    channelId: asSnowflake(sent.channelId),
    roleId: orNull(asSnowflake)(sent.roleId),
    posts: withStreams ? asOneOf(ALERT_POSTS)(sent.posts) : 'all',
    message: asContent(sent.message),
    liveMessage: withStreams ? asContent(sent.liveMessage) : null,
  };
}

/** A message as it's saved: null while it's still the default one, so it keeps following the server's language. */
const storedContent = (content: SlotContent, defaults: SlotContent) => (JSON.stringify(content) === JSON.stringify(defaults) ? null : content);

export async function saveSocialAlertPage(access: Access, alertId: string, body: unknown): Promise<SocialAlertAnswer> {
  const { guild } = access;
  const t = guildTranslate(guild);
  const input = asFields(body);
  const version = asText(64)(input.version);
  const alert = await load(guild, alertId);
  if (versionOf(alert) !== version) throw new ApiError('outdated');
  const withStreams = hasStreams(alert.platform);
  const settings = asAlertSettings(input.settings, withStreams);

  checkOpenChannel(guild, settings.channelId, alert.channelId, ALERT_PERMISSIONS);
  checkKnownRoles(guild, settings.roleId ? [settings.roleId] : [], alert.roleId ? [alert.roleId] : []);
  const checked = (kind: AlertMessageKind, content: SlotContent) =>
    checkedSlotContent(access, content, alertContentOf(alert, kind, t), DiscordLimits.messageTextLength);
  const message = await checked('message', settings.message);
  const liveMessage = settings.liveMessage && (await checked('live', settings.liveMessage));

  await updateSocialAlert(alert.id, {
    enabled: settings.enabled,
    channelId: settings.channelId,
    roleId: settings.roleId,
    posts: settings.posts,
    message: storedContent(message, defaultAlertContent(alert.platform, 'message', t)),
    liveMessage: liveMessage && storedContent(liveMessage, defaultAlertContent(alert.platform, 'live', t)),
  });
  return getSocialAlertPage(access, alert.id);
}

export async function removeSocialAlert({ guild }: Access, alertId: string): Promise<null> {
  await deleteSocialAlert((await load(guild, alertId)).id);
  return null;
}
