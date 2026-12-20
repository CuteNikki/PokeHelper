import { escapeMarkdown, type Client, type Guild, type PermissionsString, roleMention } from 'discord.js';

import { getActiveSocialAlerts, markSeen, type AlertPlatform, type SocialAlert } from 'database/socialAlerts';

import { MINUTE } from 'utility/duration';
import type { Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { ownsGuild } from 'utility/shards';
import { fetchItems, type FeedItem } from 'utility/socialAlerts/sources';

/**
 * Social alerts: a post in a channel whenever something new comes out somewhere, like a video on a YouTube channel. Each source is
 * read once per run, however many servers follow it, and what's out when an alert is made counts as seen, so only what's new is posted.
 */

export const MAX_SOCIAL_ALERTS = 10;
export const MAX_ALERT_MESSAGE_LENGTH = 500;
/** What's typed for a source: a handle, a link or a feed's address. */
export const MAX_SOURCE_LENGTH = 300;
/** How often the sources are read. */
export const ALERT_INTERVAL = 10 * MINUTE;
/** The most posted per alert per run, so a source that posts a lot at once can't flood a channel. */
const MAX_POSTS_PER_RUN = 3;
/** How many of the newest things an alert remembers, more than a source shows at once. */
const MAX_SEEN = 50;

export const ALERT_PLATFORMS = ['youtube', 'bluesky', 'rss'] as const satisfies readonly AlertPlatform[];

/** What the bot needs in the channel it posts in, with the link's preview. */
export const ALERT_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages', 'EmbedLinks'];

export const PLACEHOLDERS = ['{title}', '{url}', '{author}'] as const;

/** What a new alert of a platform posts, in the server's language. */
export const defaultAlertMessage = (platform: AlertPlatform, t: Translate) => t(`socialAlerts.defaults.${platform}`);

/** An alert's post about something new: its message with the placeholders filled in, and the role it pings on top. */
export function alertPost(alert: Pick<SocialAlert, 'message' | 'roleId'>, item: FeedItem) {
  const text = alert.message
    .replaceAll('{title}', escapeMarkdown(item.title))
    .replaceAll('{url}', item.url)
    .replaceAll('{author}', escapeMarkdown(item.author));
  return alert.roleId ? `${roleMention(alert.roleId)} ${text}` : text;
}

/** What's new for an alert: what it hasn't seen, oldest first, as many as it posts at once. */
export function newItems(alert: Pick<SocialAlert, 'seen'>, items: FeedItem[]) {
  const seen = new Set(alert.seen);
  return items
    .filter((item) => !seen.has(item.id))
    .slice(0, MAX_POSTS_PER_RUN)
    .reverse();
}

/** What an alert remembers after a run: everything the source shows now, then what it remembered, newest first. */
export const seenAfter = (alert: Pick<SocialAlert, 'seen'>, items: FeedItem[]) =>
  [...new Set([...items.map(({ id }) => id), ...alert.seen])].slice(0, MAX_SEEN);

/** Post what's new for one alert. A channel that's gone or can't be posted in is skipped, and the items count as seen. */
async function runAlert(guild: Guild, alert: SocialAlert, items: FeedItem[]) {
  const fresh = newItems(alert, items);
  const channel = guild.channels.cache.get(alert.channelId);
  if (fresh.length > 0 && channel?.isSendable()) {
    for (const item of fresh) {
      await channel
        .send({ content: alertPost(alert, item), allowedMentions: { roles: alert.roleId ? [alert.roleId] : [] } })
        .catch((error: unknown) => logger.warn(error, `Failed to post social alert ${alert.id} in guild ${guild.id}`));
    }
  }
  await markSeen(alert.id, seenAfter(alert, items));
}

/** Read every source followed on the servers this process has, once each, and post what's new. */
export async function runAlertJob(client: Client) {
  const alerts = (await getActiveSocialAlerts()).filter((alert) => client.guilds.cache.has(alert.guildId) && ownsGuild(client, alert.guildId));
  const bySource = Map.groupBy(alerts, (alert) => `${alert.platform}:${alert.source}`);
  for (const group of bySource.values()) {
    const [first] = group;
    if (!first) continue;
    const items = await fetchItems(first.platform, first.source).catch((error: unknown) => {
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
