import { XMLParser } from 'fast-xml-parser';

import type { AlertPlatform } from 'generated/prisma/client';

import { FetchError, fetchText, MAX_PAGE_SIZE } from 'utility/socialAlerts/fetch';

/** Something new from a source, like a video. */
export interface FeedItem {
  /** Stays the same, so it's posted once. */
  id: string;
  title: string;
  url: string;
  author: string;
}

/** What an alert follows, as it's saved: the platform's ID for it, and its name. */
export interface ResolvedSource {
  source: string;
  label: string;
}

/** The most items looked at per source, newest first. */
const MAX_ITEMS = 15;
/** The longest a title can be in a post, as a Bluesky post's text is its title. */
const MAX_TITLE_LENGTH = 200;

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', textNodeName: '#text' });

/** One or several of something in parsed XML, as a list. */
const listOf = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
/** The text of an XML node, which can be an object with attributes. */
function textOf(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (value && typeof value === 'object' && '#text' in value) return textOf(value['#text']);
  return '';
}
const shorten = (text: string) => (text.length > MAX_TITLE_LENGTH ? `${text.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…` : text);

type Node = Record<string, unknown>;

/** The items of an RSS or Atom feed, and its title. */
export function parseFeed(text: string): { title: string; items: FeedItem[] } {
  const parsed = xml.parse(text) as Node;
  const rss = (parsed.rss as Node | undefined)?.channel as Node | undefined;
  if (rss) {
    const items = listOf(rss.item as Node | Node[]).map((item) => {
      const url = textOf(item.link);
      return {
        id: textOf(item.guid) || url || textOf(item.title),
        title: shorten(textOf(item.title)),
        url,
        author: textOf(item['dc:creator']) || textOf(item.author) || textOf(rss.title),
      };
    });
    return { title: textOf(rss.title), items };
  }
  const atom = parsed.feed as Node | undefined;
  if (atom) {
    const feedAuthor = textOf((atom.author as Node | undefined)?.name);
    const items = listOf(atom.entry as Node | Node[]).map((entry) => {
      const links = listOf(entry.link as Node | Node[]);
      const link = links.find((candidate) => !candidate['@_rel'] || candidate['@_rel'] === 'alternate') ?? links[0];
      return {
        id: textOf(entry['yt:videoId']) || textOf(entry.id) || textOf(link?.['@_href']),
        title: shorten(textOf(entry.title)),
        url: textOf(link?.['@_href']),
        author: textOf((entry.author as Node | undefined)?.name) || feedAuthor,
      };
    });
    return { title: textOf(atom.title), items };
  }
  throw new FetchError('Not a feed');
}

const youtubeFeed = (channelId: string) => `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
const BLUESKY_API = 'https://public.api.bsky.app/xrpc';

/** A YouTube channel's ID from what was typed: the ID, a link to the channel, or its @handle, looked up on its page. */
async function youtubeChannelId(input: string): Promise<string | null> {
  const id = /(?:^|\/channel\/)(UC[\w-]{22})(?:$|[/?])/.exec(input)?.[1];
  if (id) return id;
  const handle = /(?:^|youtube\.com\/)@([\w.-]+)/.exec(input)?.[1];
  if (!handle) return null;
  // Without this, YouTube asks visitors from the EU to agree to cookies first
  const page = await fetchText(`https://www.youtube.com/@${handle}`, { Cookie: 'SOCS=CAI' }, MAX_PAGE_SIZE);
  // The page's own channel, as other IDs on it can be of channels it shows, like featured ones
  const own = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/.exec(page) ?? /"externalId":"(UC[\w-]{22})"/.exec(page);
  return own?.[1] ?? null;
}

/** A Bluesky handle from what was typed: the handle, with or without @, or a link to the profile. */
const blueskyHandle = (input: string) => /(?:bsky\.app\/profile\/)?@?([\w.:-]+)\/?$/.exec(input)?.[1]?.toLowerCase() ?? null;

interface BlueskyProfile {
  did: string;
  handle: string;
  displayName?: string;
}

async function blueskyJson<T>(method: string, query: Record<string, string>): Promise<T> {
  return JSON.parse(await fetchText(`${BLUESKY_API}/${method}?${new URLSearchParams(query).toString()}`)) as T;
}

/** What an alert follows, from what someone typed, checked by reading it once. Null when there's no such thing. */
export async function resolveSource(platform: AlertPlatform, input: string): Promise<ResolvedSource | null> {
  const typed = input.trim();
  try {
    switch (platform) {
      case 'youtube': {
        const channelId = await youtubeChannelId(typed);
        if (!channelId) return null;
        const { title } = parseFeed(await fetchText(youtubeFeed(channelId)));
        return { source: channelId, label: title || channelId };
      }
      case 'bluesky': {
        const handle = blueskyHandle(typed);
        if (!handle) return null;
        const profile = await blueskyJson<BlueskyProfile>('app.bsky.actor.getProfile', { actor: handle });
        return { source: profile.did, label: `@${profile.handle}` };
      }
      case 'rss': {
        const url = new URL(typed);
        const { title } = parseFeed(await fetchText(url.href));
        return { source: url.href, label: title || url.hostname };
      }
    }
  } catch {
    return null;
  }
}

interface BlueskyFeed {
  feed: { post: { uri: string; author: BlueskyProfile; record: { text?: string } }; reason?: unknown }[];
}

/** What's newest from a source, newest first. Throws when it can't be read right now. */
export async function fetchItems(platform: AlertPlatform, source: string): Promise<FeedItem[]> {
  switch (platform) {
    case 'youtube':
      return parseFeed(await fetchText(youtubeFeed(source))).items.slice(0, MAX_ITEMS);
    case 'rss':
      return parseFeed(await fetchText(source)).items.slice(0, MAX_ITEMS);
    case 'bluesky': {
      const { feed } = await blueskyJson<BlueskyFeed>('app.bsky.feed.getAuthorFeed', { actor: source, filter: 'posts_no_replies', limit: String(MAX_ITEMS) });
      // Reposts have a reason, and are someone else's
      return feed
        .filter((entry) => !entry.reason)
        .map(({ post }) => ({
          id: post.uri,
          title: shorten(post.record.text ?? ''),
          url: `https://bsky.app/profile/${post.author.handle}/post/${post.uri.split('/').at(-1)}`,
          author: post.author.displayName || `@${post.author.handle}`,
        }));
    }
  }
}

/** Where people find what an alert follows. */
export function sourceUrl(platform: AlertPlatform, source: string): string {
  switch (platform) {
    case 'youtube':
      return `https://www.youtube.com/channel/${source}`;
    case 'bluesky':
      return `https://bsky.app/profile/${source}`;
    case 'rss':
      return source;
  }
}
