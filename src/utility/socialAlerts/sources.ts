import { XMLParser } from 'fast-xml-parser';

import type { AlertPlatform } from 'generated/prisma/client';

import { artistReleases, musicArtist, podcastFeed, releaseCover, releaseLink } from 'utility/socialAlerts/apple';
import { FetchError, fetchText, MAX_PAGE_SIZE } from 'utility/socialAlerts/fetch';
import { kickChannel, kickChannelBySlug, kickSlug } from 'utility/socialAlerts/kick';
import { twitchLogin, twitchStream, twitchUser, twitchVideos } from 'utility/socialAlerts/twitch';

/** What something new is: a post or entry, a video, or a stream that just started. */
export type ItemKind = 'post' | 'video' | 'stream';

/** Something new from a source, like a video. */
export interface FeedItem {
  /** Stays the same, so it's posted once. */
  id: string;
  kind: ItemKind;
  title: string;
  url: string;
  author: string;
  /** A picture of it, like a video's thumbnail. */
  thumbnail: string | null;
  /** What's played on a Twitch or Kick stream. */
  game: string | null;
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
/** Numeric character references like `&#038;`, which the parser leaves as they are. A broken one stays too. */
const decodeNumeric = (text: string) =>
  text.replace(/&#(?:x([\da-f]+)|(\d+));/gi, (reference, hex: string | undefined, decimal: string | undefined) => {
    const code = hex ? Number.parseInt(hex, 16) : Number(decimal);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : reference;
  });
/** The text of an XML node, which can be an object with attributes. */
function textOf(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return decodeNumeric(String(value).trim());
  if (value && typeof value === 'object' && '#text' in value) return textOf(value['#text']);
  return '';
}
/** A link to a picture, which Discord only shows over https. */
const imageLink = (value: unknown) => (typeof value === 'string' && value.startsWith('https://') ? value : null);
const shorten = (text: string) => (text.length > MAX_TITLE_LENGTH ? `${text.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…` : text);

type Node = Record<string, unknown>;

/** The items of an RSS or Atom feed, and its title. */
export function parseFeed(text: string): { title: string; items: FeedItem[] } {
  const parsed = xml.parse(text) as Node;
  const rss = (parsed.rss as Node | undefined)?.channel as Node | undefined;
  if (rss) {
    const items = listOf(rss.item as Node | Node[]).map((item) => {
      const url = textOf(item.link);
      const enclosure = listOf(item.enclosure as Node | Node[]).find((each) => textOf(each['@_type']).startsWith('image/'));
      const media = listOf(item['media:content'] as Node | Node[]).find((each) => textOf(each['@_medium']) === 'image');
      // A podcast's episodes have their audio as the enclosure, and their cover, or the podcast's, as itunes:image
      const audio = listOf(item.enclosure as Node | Node[]).find((each) => textOf(each['@_type']).startsWith('audio/'));
      return {
        id: textOf(item.guid) || url || textOf(item.title),
        kind: 'post' as const,
        title: shorten(textOf(item.title)),
        url: url || textOf(audio?.['@_url']) || textOf(rss.link),
        // RSS's own author is an email address, so names come first
        author: textOf(item['dc:creator']) || textOf(item['itunes:author']) || textOf(item.author) || textOf(rss.title),
        thumbnail:
          imageLink((item['media:thumbnail'] as Node | undefined)?.['@_url']) ??
          imageLink(media?.['@_url']) ??
          imageLink(enclosure?.['@_url']) ??
          imageLink((item['itunes:image'] as Node | undefined)?.['@_href']) ??
          imageLink((rss['itunes:image'] as Node | undefined)?.['@_href']),
        game: null,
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
      const videoId = textOf(entry['yt:videoId']);
      const group = entry['media:group'] as Node | undefined;
      return {
        id: videoId || textOf(entry.id) || textOf(link?.['@_href']),
        kind: videoId ? ('video' as const) : ('post' as const),
        title: shorten(textOf(entry.title)),
        url: textOf(link?.['@_href']),
        author: textOf((entry.author as Node | undefined)?.name) || feedAuthor,
        thumbnail:
          imageLink((group?.['media:thumbnail'] as Node | undefined)?.['@_url']) ?? imageLink((entry['media:thumbnail'] as Node | undefined)?.['@_url']),
        game: null,
      };
    });
    return { title: textOf(atom.title), items };
  }
  throw new FetchError('Not a feed');
}

/**
 * A feed that was cut off, as only the start of a big one is read, ended after its last whole item, so it can be read like the rest.
 * Feeds have their newest items first, so it's the oldest that are left out.
 */
export function closeFeed(text: string): string {
  if (/<\/(?:rss|feed)>\s*$/.test(text)) return text;
  const item = text.lastIndexOf('</item>');
  if (item !== -1) return `${text.slice(0, item + '</item>'.length)}</channel></rss>`;
  const entry = text.lastIndexOf('</entry>');
  return entry === -1 ? text : `${text.slice(0, entry + '</entry>'.length)}</feed>`;
}

/** A feed's title and items, of only its start when it's too big. */
const readFeed = async (url: string) => parseFeed(closeFeed(await fetchText(url, {}, undefined, true)));

const youtubeFeed = (channelId: string) => `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
const BLUESKY_API = 'https://public.api.bsky.app/xrpc';

const YOUTUBE_HANDLE = /(?:^|youtube\.com\/)@([\p{L}\p{M}\p{N}_.·-]+)/u;
/** A link with its percent-encoded letters written out, or as it is when it can't be. */
const decodedLink = (input: string) => {
  try {
    return decodeURIComponent(input);
  } catch {
    return input;
  }
};

/** A YouTube channel's ID from what was typed: the ID, a link to the channel, or its @handle, looked up on its page. */
async function youtubeChannelId(input: string): Promise<string | null> {
  const id = /(?:^|\/channel\/)(UC[\w-]{22})(?:$|[/?])/.exec(input)?.[1];
  if (id) return id;
  // Handles can have letters of any language, which a link has percent-encoded
  const handle = YOUTUBE_HANDLE.exec(decodedLink(input))?.[1];
  if (!handle) return null;
  // Without this, YouTube asks visitors from the EU to agree to cookies first
  const page = await fetchText(`https://www.youtube.com/@${encodeURIComponent(handle)}`, { Cookie: 'SOCS=CAI' }, MAX_PAGE_SIZE);
  // The page's own channel, as other IDs on it can be of channels it shows, like featured ones
  const own = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/.exec(page) ?? /"externalId":"(UC[\w-]{22})"/.exec(page);
  return own?.[1] ?? null;
}

/** What a YouTube video is, from its page: a stream that's on now, one that's only planned, or a video, also one of a stream that ended. */
async function youtubeState(videoId: string): Promise<'live' | 'upcoming' | 'video'> {
  const page = await fetchText(`https://www.youtube.com/watch?v=${videoId}`, { Cookie: 'SOCS=CAI' }, MAX_PAGE_SIZE);
  if (/"isUpcoming":true/.test(page)) return 'upcoming';
  return /"isLiveNow":true/.test(page) ? 'live' : 'video';
}

/**
 * YouTube's feed has streams like videos, already once they're planned. Each new one is looked up: a stream that's on is posted as one,
 * and a planned one is left out, so it comes up as new again until it starts. One that can't be looked up now is left out too.
 */
async function withStreams(items: FeedItem[], isNew: (id: string) => boolean): Promise<FeedItem[]> {
  const checked: FeedItem[] = [];
  for (const item of items) {
    if (item.kind !== 'video' || !isNew(item.id)) {
      checked.push(item);
      continue;
    }
    const state = await youtubeState(item.id).catch(() => 'upcoming' as const);
    if (state !== 'upcoming') checked.push(state === 'live' ? { ...item, kind: 'stream' } : item);
  }
  return checked;
}

/** A Bluesky handle from what was typed: the handle, with or without @, or a link to the profile. */
const blueskyHandle = (input: string) => /(?:bsky\.app\/profile\/)?@?([\w.:-]+)\/?$/.exec(input)?.[1]?.toLowerCase() ?? null;

interface BlueskyProfile {
  avatar?: string;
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
      case 'twitch': {
        const login = twitchLogin(typed);
        const user = login ? await twitchUser(login) : null;
        if (!user) return null;
        // The link to it is made from the label, which is its login unless the display name only writes it differently
        return { source: user.id, label: user.display_name.toLowerCase() === user.login ? user.display_name : user.login };
      }
      case 'kick': {
        const slug = kickSlug(typed);
        const found = slug ? await kickChannelBySlug(slug) : null;
        return found && { source: String(found.broadcaster_user_id), label: found.slug };
      }
      case 'bluesky': {
        const handle = blueskyHandle(typed);
        if (!handle) return null;
        const profile = await blueskyJson<BlueskyProfile>('app.bsky.actor.getProfile', { actor: handle });
        return { source: profile.did, label: `@${profile.handle}` };
      }
      case 'rss': {
        const url = new URL(typed);
        const { title } = await readFeed(url.href);
        return { source: url.href, label: title || url.hostname };
      }
      case 'music': {
        const artist = await musicArtist(typed);
        return artist && { source: String(artist.artistId), label: artist.artistName };
      }
      case 'podcast': {
        // A feed's own address works too, for podcasts Apple doesn't list
        const isFeed = /^https?:\/\//.test(typed) && !/^https?:\/\/podcasts\.apple\.com\//.test(typed);
        const found = isFeed ? null : await podcastFeed(typed);
        const feedUrl = found?.feedUrl ?? (isFeed ? new URL(typed).href : null);
        if (!feedUrl) return null;
        const { title } = await readFeed(feedUrl);
        return { source: feedUrl, label: found?.name ?? (title || new URL(feedUrl).hostname) };
      }
    }
  } catch {
    return null;
  }
}

interface BlueskyEmbed {
  images?: { thumb?: string }[];
  external?: { thumb?: string };
  media?: BlueskyEmbed;
}

interface BlueskyFeed {
  feed: { post: { uri: string; author: BlueskyProfile; record: { text?: string }; embed?: BlueskyEmbed }; reason?: unknown }[];
}

const blueskyPicture = (embed: BlueskyEmbed | undefined): string | null =>
  imageLink(embed?.images?.[0]?.thumb) ?? imageLink(embed?.external?.thumb) ?? (embed?.media ? blueskyPicture(embed.media) : null);

/** Twitch's preview pictures have their size in their links. Streams get a new link each time, as Twitch's stays the same for a while. */
const twitchPicture = (template: string, isLive: boolean) =>
  imageLink(`${template.replace(/%?\{width\}/, '1280').replace(/%?\{height\}/, '720')}${isLive ? `?t=${Date.now()}` : ''}`);

/**
 * What's newest from a source, newest first. Throws when it can't be read right now.
 * @param isNew Whether an item wasn't posted yet, which only YouTube's have to be looked up for, to tell streams apart.
 */
export async function fetchItems(platform: AlertPlatform, source: string, isNew: (id: string) => boolean = () => true): Promise<FeedItem[]> {
  switch (platform) {
    case 'youtube':
      return withStreams(parseFeed(await fetchText(youtubeFeed(source))).items.slice(0, MAX_ITEMS), isNew);
    case 'twitch': {
      const [stream, videos] = await Promise.all([twitchStream(source), twitchVideos(source, MAX_ITEMS)]);
      const live: FeedItem[] = stream
        ? [
            {
              id: `stream:${stream.id}`,
              kind: 'stream',
              title: shorten(stream.title),
              url: `https://www.twitch.tv/${stream.user_login}`,
              author: stream.user_name,
              thumbnail: twitchPicture(stream.thumbnail_url, true),
              game: stream.game_name || null,
            },
          ]
        : [];
      return [
        ...live,
        ...videos.map((video): FeedItem => ({
          id: `video:${video.id}`,
          kind: 'video',
          title: shorten(video.title),
          url: video.url,
          author: video.user_name,
          thumbnail: twitchPicture(video.thumbnail_url, false),
          game: null,
        })),
      ];
    }
    case 'kick': {
      const found = await kickChannel(source);
      if (!found?.stream?.is_live) return [];
      return [
        {
          // A stream has no ID of its own, so it's told apart by when it started
          id: `stream:${found.stream.start_time}`,
          kind: 'stream',
          title: shorten(found.stream_title),
          url: `https://kick.com/${found.slug}`,
          author: found.slug,
          // As it is, as Kick refuses links with anything added, like the time Twitch's get
          thumbnail: imageLink(found.stream.thumbnail),
          game: found.category?.name ?? null,
        },
      ];
    }
    case 'rss':
    case 'podcast':
      return (await readFeed(source)).items.slice(0, MAX_ITEMS);
    case 'music':
      return (await artistReleases(source, MAX_ITEMS)).map((release) => ({
        id: `release:${release.collectionId}`,
        kind: 'post' as const,
        title: shorten(release.collectionName),
        url: releaseLink(release),
        author: release.artistName,
        thumbnail: imageLink(releaseCover(release)),
        game: null,
      }));
    case 'bluesky': {
      const { feed } = await blueskyJson<BlueskyFeed>('app.bsky.feed.getAuthorFeed', { actor: source, filter: 'posts_no_replies', limit: String(MAX_ITEMS) });
      // Reposts have a reason, and are someone else's
      return feed
        .filter((entry) => !entry.reason)
        .map(({ post }) => ({
          id: post.uri,
          kind: 'post' as const,
          title: shorten(post.record.text ?? ''),
          url: `https://bsky.app/profile/${post.author.handle}/post/${post.uri.split('/').at(-1)}`,
          author: post.author.displayName || `@${post.author.handle}`,
          thumbnail: blueskyPicture(post.embed) ?? imageLink(post.author.avatar),
          game: null,
        }));
    }
  }
}

/** Where people find what an alert follows. */
export function sourceUrl({ platform, source, label }: { platform: AlertPlatform; source: string; label: string }): string {
  switch (platform) {
    case 'youtube':
      return `https://www.youtube.com/channel/${source}`;
    case 'twitch':
      return `https://www.twitch.tv/${label.toLowerCase()}`;
    case 'kick':
      return `https://kick.com/${label}`;
    case 'bluesky':
      return `https://bsky.app/profile/${source}`;
    case 'rss':
    case 'podcast':
      return source;
    case 'music':
      return `https://music.apple.com/artist/${source}`;
  }
}
