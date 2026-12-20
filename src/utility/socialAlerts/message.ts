import type { Guild } from 'discord.js';

import type { SlotContent } from 'api/types';

import type { AlertPlatform, SocialAlert } from 'generated/prisma/client';
import { postableIn } from 'utility/cards/message';
import type { Translate } from 'utility/i18next';
import { isEmptyContent, withoutSlots } from 'utility/messages/content';
import { asSlotContent, buildSlotMessage, textOf } from 'utility/messages/slots';
import type { ResponsePayload } from 'utility/response';
import type { FeedItem } from 'utility/socialAlerts/sources';
import { fillContent, pictureFrom, templatesOf } from 'utility/welcome/content';
import { placeholderValues } from 'utility/welcome/message';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

/** An alert has a message for what's new, and one for streams that start, on platforms that have them. */
export type AlertMessageKind = 'message' | 'live';

/** The platforms with videos and streams, which have a message for streams too. Kick only has streams, so its one message is for them. */
export const STREAM_PLATFORMS: AlertPlatform[] = ['youtube', 'twitch'];
export const hasStreams = (platform: AlertPlatform) => STREAM_PLATFORMS.includes(platform);

/** What its buttons have in their custom IDs in place of a custom message's ID, followed by the alert's ID. */
export const ALERT_MESSAGE_ID: Record<AlertMessageKind, string> = { message: 'alert-', live: 'alertlive-' };

/** The color of boxes while none is set: each platform's own. */
export const ALERT_COLORS: Record<AlertPlatform, number> = {
  youtube: 0xff0033,
  twitch: 0x9146ff,
  kick: 0x53fc18,
  bluesky: 0x1185fe,
  rss: 0xf26522,
  music: 0xfa2d48,
  podcast: 0x9933cc,
};

/** The texts of the default message, which are in the server's language while they're null: the ping, and what's new. */
export const ALERT_TEXT_ID = { ping: 'ping', text: 'text' } as const;

/** What the texts that weren't changed say, by their IDs. */
export const alertDefaultTexts = (platform: AlertPlatform, kind: AlertMessageKind, t: Translate): Record<string, string> => ({
  [ALERT_TEXT_ID.ping]: '{alert.role}',
  [ALERT_TEXT_ID.text]: t(`socialAlerts.defaults.${kind}.${platform}`),
});

/** The message while it wasn't changed: the ping, then a box with what's new, its picture and a button to it. */
export const defaultAlertContent = (platform: AlertPlatform, kind: AlertMessageKind, t: Translate): SlotContent => ({
  parts: [
    textOf(ALERT_TEXT_ID.ping),
    {
      id: 'box',
      type: 'box',
      color: null,
      spoiler: false,
      blocks: [
        textOf(ALERT_TEXT_ID.text),
        { id: 'picture', type: 'pictures', pictures: [pictureFrom('picture', '{alert.thumbnail}')] },
        {
          id: 'buttons',
          type: 'buttons',
          buttons: [
            {
              id: 'open',
              label: t(`socialAlerts.button.${kind === 'live' ? 'live' : platform}`),
              emoji: null,
              color: 'secondary',
              action: { type: 'link', url: '{alert.url}' },
            },
          ],
        },
      ],
    },
  ],
});

/** One of an alert's messages as it's stored, or the default one for none. */
export const alertContentOf = (alert: Pick<SocialAlert, 'platform' | 'message' | 'liveMessage'>, kind: AlertMessageKind, t: Translate): SlotContent =>
  asSlotContent(kind === 'live' ? alert.liveMessage : alert.message, [], () => defaultAlertContent(alert.platform, kind, t));

/** Which of its messages an alert posts about something new. */
export const messageKindOf = (platform: AlertPlatform, item: Pick<FeedItem, 'kind'>): AlertMessageKind =>
  item.kind === 'stream' && hasStreams(platform) ? 'live' : 'message';

/** What the alert's placeholders say about something new. */
export const alertValues = (alert: Pick<SocialAlert, 'roleId' | 'platform'>, item: FeedItem, t: Translate): NonNullable<PlaceholderValues['alert']> => ({
  title: item.title,
  url: item.url,
  author: item.author,
  thumbnail: item.thumbnail,
  platform: t(`socialAlerts.platforms.${alert.platform}`),
  game: item.game,
  roleId: alert.roleId,
});

/** Fill in a message for something new, falling back to the default one when it ends up empty, which Discord refuses. */
export function buildAlertContent(
  alert: Pick<SocialAlert, 'id' | 'platform'>,
  content: SlotContent,
  kind: AlertMessageKind,
  values: PlaceholderValues,
  t: Translate,
): ResponsePayload {
  const texts = alertDefaultTexts(alert.platform, kind, t);
  const fill = (from: SlotContent) => withoutSlots(fillContent(from, (id) => texts[id] ?? '', values, t).content);
  const filled = fill(content);
  return buildSlotMessage(
    `${ALERT_MESSAGE_ID[kind]}${alert.id}`,
    isEmptyContent(filled) ? fill(defaultAlertContent(alert.platform, kind, t)) : filled,
    texts,
    {},
    ALERT_COLORS[alert.platform],
  );
}

/** The post about something new, which only pings the alert's role. */
export async function buildAlertMessage(guild: Guild, alert: SocialAlert, item: FeedItem, t: Translate): Promise<ResponsePayload> {
  const kind = messageKindOf(alert.platform, item);
  const content = postableIn(guild, alert.channelId, alertContentOf(alert, kind, t));
  const texts = alertDefaultTexts(alert.platform, kind, t);
  // The server's placeholders are filled as for the bot, as nobody else is who a post is for
  const me = guild.members.me ?? (await guild.members.fetchMe());
  const values = await placeholderValues(
    me,
    templatesOf(content, (id) => texts[id] ?? ''),
  );
  const payload = buildAlertContent(alert, content, kind, { ...values, alert: alertValues(alert, item, t) }, t);
  return { ...payload, allowedMentions: { roles: alert.roleId ? [alert.roleId] : [] } };
}
