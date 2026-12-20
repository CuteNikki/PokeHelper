import type { Client, Guild, PermissionsString } from 'discord.js';

import { getActiveSocialAlerts, markSeen, type AlertPlatform, type SocialAlert } from 'database/socialAlerts';

import { MINUTE } from 'utility/duration';
import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { ownsGuild } from 'utility/shards';
import { buildAlertMessage } from 'utility/socialAlerts/message';
import { fetchItems, type FeedItem } from 'utility/socialAlerts/sources';
import { hasKickKeys } from 'utility/socialAlerts/kick';
import { hasTwitchKeys } from 'utility/socialAlerts/twitch';

/**
 * Social alerts: a post in a channel whenever something new comes out somewhere, like a video on a YouTube channel, a stream on Twitch or an
 * artist's new single.
 * Each source is read once per run, however many servers follow it, and what's out when an alert is made counts as seen, so only what's
 * new is posted.
 */

export const MAX_SOCIAL_ALERTS = 10;
/** What's typed for a source: a handle, a link or a feed's address. */
export const MAX_SOURCE_LENGTH = 300;
/** How often the job runs. Each platform's sources are read less often, see {@link CHECK_EVERY}. */
export const ALERT_INTERVAL = 2 * MINUTE;
/** How often each platform's sources are read: streams soon after they start, and feeds, which change slowly, less often. */
export const CHECK_EVERY: Record<AlertPlatform, number> = {
  twitch: 2 * MINUTE,
  kick: 2 * MINUTE,
  youtube: 5 * MINUTE,
  bluesky: 10 * MINUTE,
  rss: 10 * MINUTE,
  podcast: 10 * MINUTE,
  // Releases come out rarely, and Apple asks for few requests
  music: 15 * MINUTE,
};
/** A run that comes a little early still reads a source that's due. */
const CHECK_SLACK = 30_000;
/** The most posted per alert per run, so a source that posts a lot at once can't flood a channel. */
const MAX_POSTS_PER_RUN = 3;
/** How many of the newest things an alert remembers, more than a source shows at once. */
const MAX_SEEN = 50;

export const ALL_ALERT_PLATFORMS = ['youtube', 'twitch', 'kick', 'bluesky', 'music', 'podcast', 'rss'] as const satisfies readonly AlertPlatform[];
/** Twitch and Kick need the bot's own app keys, so they're only offered where it has them. */
export const alertPlatforms = (): AlertPlatform[] =>
  ALL_ALERT_PLATFORMS.filter((platform) => (platform === 'twitch' ? hasTwitchKeys() : platform === 'kick' ? hasKickKeys() : true));
export const ALERT_POSTS = ['all', 'videos', 'streams'] as const;

/** What the bot needs in the channel it posts in. */
export const ALERT_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];

/** Whether an alert posts something of that kind: posts always, videos and streams as it's set to. */
export const wantsItem = (alert: Pick<SocialAlert, 'posts'>, item: Pick<FeedItem, 'kind'>) =>
  item.kind === 'post' || alert.posts === 'all' || (alert.posts === 'videos' ? item.kind === 'video' : item.kind === 'stream');

/** What's new for an alert: what it hasn't seen and posts, oldest first, as many as it posts at once. */
export function newItems(alert: Pick<SocialAlert, 'seen' | 'posts'>, items: FeedItem[]) {
  const seen = new Set(alert.seen);
  return items
    .filter((item) => !seen.has(item.id) && wantsItem(alert, item))
    .slice(0, MAX_POSTS_PER_RUN)
    .reverse();
}

/** What an alert remembers after a run: everything the source shows now, then what it remembered, newest first. */
export const seenAfter = (alert: Pick<SocialAlert, 'seen'>, items: FeedItem[]) =>
  [...new Set([...items.map(({ id }) => id), ...alert.seen])].slice(0, MAX_SEEN);

/** How many of the newest YouTube videos are looked up when an alert is made, which is where a planned stream would be. */
const LOOKUPS_WHEN_MADE = 3;

/** What's out already when an alert is made, which it never posts. A planned stream isn't, so it's still posted once it starts. */
export async function itemsOutNow(platform: AlertPlatform, source: string): Promise<FeedItem[]> {
  let lookups = 0;
  return fetchItems(platform, source, () => lookups++ < LOOKUPS_WHEN_MADE).catch((): FeedItem[] => []);
}

/** Whether a source is due to be read again: some alert of it wasn't checked for as long as its platform waits. */
const isDue = (alerts: SocialAlert[], now: number) =>
  alerts.some(({ platform, checkedAt }) => !checkedAt || now - checkedAt.getTime() >= CHECK_EVERY[platform] - CHECK_SLACK);

/** Post what's new for one alert. A channel that's gone or can't be posted in is skipped, and the items count as seen. */
async function runAlert(guild: Guild, alert: SocialAlert, items: FeedItem[]) {
  const fresh = newItems(alert, items);
  const channel = guild.channels.cache.get(alert.channelId);
  if (fresh.length > 0 && channel?.isSendable()) {
    const t = guildTranslate(guild);
    for (const item of fresh) {
      await buildAlertMessage(guild, alert, item, t)
        .then((message) => channel.send(message))
        .catch((error: unknown) => logger.warn(error, `Failed to post social alert ${alert.id} in guild ${guild.id}`));
    }
  }
  await markSeen(alert.id, seenAfter(alert, items));
}

/** Read every source that's due on the servers this process has, once each, and post what's new. */
export async function runAlertJob(client: Client) {
  const now = Date.now();
  const alerts = (await getActiveSocialAlerts()).filter((alert) => client.guilds.cache.has(alert.guildId) && ownsGuild(client, alert.guildId));
  const bySource = Map.groupBy(alerts, (alert) => `${alert.platform}:${alert.source}`);
  for (const group of bySource.values()) {
    const [first] = group;
    if (!first || !isDue(group, now)) continue;
    // Only what some alert hasn't seen yet is looked at more closely, like whether a YouTube video is a stream
    const isNew = (id: string) => group.some((alert) => !alert.seen.includes(id));
    const items = await fetchItems(first.platform, first.source, isNew).catch((error: unknown) => {
      logger.warn(error, `Failed to read ${first.platform} source ${first.source}`);
      return null;
    });
    if (!items) continue;
    for (const alert of group) {
      const guild = client.guilds.cache.get(alert.guildId);
      if (guild) await runAlert(guild, alert, items).catch((error: unknown) => logger.error(error, `Social alert ${alert.id} failed`));
    }
  }
}
