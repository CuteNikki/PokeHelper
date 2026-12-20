import { beforeAll, expect, test } from 'bun:test';

import { getTranslate, initI18Next } from 'utility/i18next';
import { newItems, seenAfter, wantsItem } from 'utility/socialAlerts';
import { appleId, releaseCover, releaseLink } from 'utility/socialAlerts/apple';
import { isPublicAddress } from 'utility/socialAlerts/fetch';
import { kickSlug } from 'utility/socialAlerts/kick';
import { alertValues, buildAlertContent, defaultAlertContent, messageKindOf } from 'utility/socialAlerts/message';
import { closeFeed, parseFeed, type FeedItem } from 'utility/socialAlerts/sources';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

beforeAll(() => initI18Next());

const RSS = `<?xml version="1.0"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Pokémon News</title>
    <item><title>New &amp; shiny</title><link>https://example.com/2</link><guid>post-2</guid><dc:creator>Oak</dc:creator><enclosure url="https://example.com/2.png" type="image/png"/></item>
    <item><title>Older &#8211; &#x27;one&#39;</title><link>https://example.com/1?a=1&#038;b=2</link></item>
  </channel>
</rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
  <title>Some Channel</title>
  <author><name>Some Channel</name></author>
  <entry>
    <id>yt:video:abc</id><yt:videoId>abc</yt:videoId><title>A video</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=abc"/>
    <media:group><media:thumbnail url="https://i.ytimg.com/vi/abc/hqdefault.jpg" width="480" height="360"/></media:group>
  </entry>
</feed>`;

const item = (id: string, kind: FeedItem['kind'] = 'post'): FeedItem => ({
  id,
  kind,
  title: id,
  url: `https://example.com/${id}`,
  author: 'Oak',
  thumbnail: null,
  game: null,
});

test('RSS feeds are read with their title, items without a guid use their link, and numeric references are decoded', () => {
  const { title, items } = parseFeed(RSS);
  expect(title).toBe('Pokémon News');
  expect(items).toEqual([
    { id: 'post-2', kind: 'post', title: 'New & shiny', url: 'https://example.com/2', author: 'Oak', thumbnail: 'https://example.com/2.png', game: null },
    {
      id: 'https://example.com/1?a=1&b=2',
      kind: 'post',
      title: "Older \u2013 'one'",
      url: 'https://example.com/1?a=1&b=2',
      author: 'Pokémon News',
      thumbnail: null,
      game: null,
    },
  ]);
});

test('YouTube feeds use the video ID and the alternate link', () => {
  const { title, items } = parseFeed(ATOM);
  expect(title).toBe('Some Channel');
  expect(items).toEqual([
    {
      id: 'abc',
      kind: 'video',
      title: 'A video',
      url: 'https://www.youtube.com/watch?v=abc',
      author: 'Some Channel',
      thumbnail: 'https://i.ytimg.com/vi/abc/hqdefault.jpg',
      game: null,
    },
  ]);
});

const PODCAST = `<?xml version="1.0"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>Some Podcast</title><link>https://example.com</link>
    <itunes:image href="https://example.com/cover.jpg"/>
    <item><title>Episode 2</title><guid>ep-2</guid><itunes:author>Host</itunes:author><enclosure url="https://example.com/2.mp3" type="audio/mpeg"/></item>
    <item><title>Episode 1</title><guid>ep-1</guid><itunes:image href="https://example.com/1.jpg"/></item>
  </channel>
</rss>`;

test("podcast episodes link to their audio, and use their own cover or the podcast's", () => {
  expect(parseFeed(PODCAST).items).toEqual([
    { id: 'ep-2', kind: 'post', title: 'Episode 2', url: 'https://example.com/2.mp3', author: 'Host', thumbnail: 'https://example.com/cover.jpg', game: null },
    { id: 'ep-1', kind: 'post', title: 'Episode 1', url: 'https://example.com', author: 'Some Podcast', thumbnail: 'https://example.com/1.jpg', game: null },
  ]);
});

test('a feed that was cut off ends after its last whole item', () => {
  const cut = RSS.slice(0, RSS.indexOf('<item><title>Older'));
  expect(parseFeed(closeFeed(`${cut}<item><title>Old`)).items.map(({ id }) => id)).toEqual(['post-2']);
  const atom = ATOM.slice(0, ATOM.indexOf('</feed>'));
  expect(parseFeed(closeFeed(atom)).items.map(({ id }) => id)).toEqual(['abc']);
  expect(closeFeed(RSS)).toBe(RSS);
});

test("what isn't a feed is refused", () => {
  expect(() => parseFeed('<html><body>Hi</body></html>')).toThrow();
});

const VALUES = { user: {}, server: {}, now: 0 } as unknown as PlaceholderValues;
const textsOf = (payload: unknown) => JSON.stringify(payload);

test('the default message fills in the placeholders, escapes markdown and pings the role', () => {
  const t = getTranslate('en');
  const alert = { id: 'a1', platform: 'youtube' as const, roleId: '123' };
  const video = { ...item('abc', 'video'), title: 'Cool_video*', thumbnail: 'https://i.ytimg.com/vi/abc/hqdefault.jpg' };
  const payload = buildAlertContent(alert, defaultAlertContent('youtube', 'message', t), 'message', { ...VALUES, alert: alertValues(alert, video, t) }, t);
  const text = textsOf(payload);
  expect(text).toContain('<@&123>');
  expect(text).toContain('Cool\\\\_video\\\\*');
  expect(text).toContain('https://i.ytimg.com/vi/abc/hqdefault.jpg');
  expect(text).toContain('https://example.com/abc');
  expect(text).not.toContain('{alert.');
});

test('without a role or a picture, their parts are left out', () => {
  const t = getTranslate('en');
  const alert = { id: 'a1', platform: 'rss' as const, roleId: null };
  const text = textsOf(
    buildAlertContent(alert, defaultAlertContent('rss', 'message', t), 'message', { ...VALUES, alert: alertValues(alert, item('a'), t) }, t),
  );
  expect(text).not.toContain('<@&');
  expect(text).not.toContain('{alert.');
});

test('streams use the live message, and alerts post what they are set to', () => {
  expect(messageKindOf('twitch', item('s', 'stream'))).toBe('live');
  expect(messageKindOf('youtube', item('v', 'video'))).toBe('message');
  // Kick only has streams, so its one message is for them
  expect(messageKindOf('kick', item('s', 'stream'))).toBe('message');
  expect(wantsItem({ posts: 'videos' }, item('s', 'stream'))).toBe(false);
  expect(wantsItem({ posts: 'streams' }, item('v', 'video'))).toBe(false);
  expect(wantsItem({ posts: 'streams' }, item('p'))).toBe(true);
  expect(newItems({ seen: [], posts: 'streams' }, [item('s', 'stream'), item('v', 'video')]).map(({ id }) => id)).toEqual(['s']);
});

test('only unseen items are posted, at most 3, oldest first', () => {
  const items = ['e', 'd', 'c', 'b', 'a'].map((id) => item(id));
  expect(newItems({ seen: ['a'], posts: 'all' }, items).map(({ id }) => id)).toEqual(['c', 'd', 'e']);
  expect(newItems({ seen: ['e', 'd', 'c', 'b', 'a'], posts: 'all' }, items)).toEqual([]);
});

test('what was seen keeps the newest first, without repeats, and stays short', () => {
  expect(
    seenAfter(
      { seen: ['b', 'a'] },
      ['c', 'b'].map((id) => item(id)),
    ),
  ).toEqual(['c', 'b', 'a']);
  const many = Array.from({ length: 80 }, (_, index) => item(String(index)));
  expect(seenAfter({ seen: [] }, many)).toHaveLength(50);
});

test('private and local addresses are refused', () => {
  for (const address of [
    '127.0.0.1',
    '10.1.2.3',
    '192.168.0.10',
    '172.16.5.5',
    '169.254.1.1',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    'fd00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
  ])
    expect(isPublicAddress(address)).toBe(false);
  for (const address of ['1.1.1.1', '8.8.8.8', '2606:4700::1111']) expect(isPublicAddress(address)).toBe(true);
});

test('artists and podcasts are found by their Apple links, and covers are made bigger', () => {
  expect(appleId('https://music.apple.com/us/artist/taylor-swift/159260351', 'music\\.apple\\.com', 'artist')).toBe('159260351');
  expect(appleId('music.apple.com/artist/159260351', 'music\\.apple\\.com', 'artist')).toBe('159260351');
  expect(appleId('https://podcasts.apple.com/de/podcast/some-show/id1434243584?i=1', 'podcasts\\.apple\\.com', 'podcast')).toBe('1434243584');
  expect(appleId('Taylor Swift', 'music\\.apple\\.com', 'artist')).toBeUndefined();
  const release = { collectionId: 1, artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/a/b.jpg/100x100bb.jpg' };
  expect(releaseCover(release)).toBe('https://is1-ssl.mzstatic.com/image/thumb/a/b.jpg/1000x1000bb.jpg');
  expect(releaseLink(release)).toBe('https://album.link/i/1');
});

test('Kick channels are found by their name or link', () => {
  expect(kickSlug('xQc')).toBe('xqc');
  expect(kickSlug('@some-streamer')).toBe('some-streamer');
  expect(kickSlug('https://kick.com/Some_Streamer/')).toBe('some_streamer');
  expect(kickSlug('https://kick.com/a/b')).toBeNull();
  expect(kickSlug('https://twitch.tv/xqc')).toBeNull();
});
