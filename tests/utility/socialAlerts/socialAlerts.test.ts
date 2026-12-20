import { expect, test } from 'bun:test';

import { alertPost, newItems, seenAfter } from 'utility/socialAlerts';
import { isPublicAddress } from 'utility/socialAlerts/fetch';
import { parseFeed, type FeedItem } from 'utility/socialAlerts/sources';

const RSS = `<?xml version="1.0"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Pokémon News</title>
    <item><title>New &amp; shiny</title><link>https://example.com/2</link><guid>post-2</guid><dc:creator>Oak</dc:creator></item>
    <item><title>Older</title><link>https://example.com/1</link></item>
  </channel>
</rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015">
  <title>Some Channel</title>
  <author><name>Some Channel</name></author>
  <entry>
    <id>yt:video:abc</id><yt:videoId>abc</yt:videoId><title>A video</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=abc"/>
  </entry>
</feed>`;

const item = (id: string): FeedItem => ({ id, title: id, url: `https://example.com/${id}`, author: 'Oak' });

test('RSS feeds are read with their title, and items without a guid use their link', () => {
  const { title, items } = parseFeed(RSS);
  expect(title).toBe('Pokémon News');
  expect(items).toEqual([
    { id: 'post-2', title: 'New & shiny', url: 'https://example.com/2', author: 'Oak' },
    { id: 'https://example.com/1', title: 'Older', url: 'https://example.com/1', author: 'Pokémon News' },
  ]);
});

test('YouTube feeds use the video ID and the alternate link', () => {
  const { title, items } = parseFeed(ATOM);
  expect(title).toBe('Some Channel');
  expect(items).toEqual([{ id: 'abc', title: 'A video', url: 'https://www.youtube.com/watch?v=abc', author: 'Some Channel' }]);
});

test("what isn't a feed is refused", () => {
  expect(() => parseFeed('<html><body>Hi</body></html>')).toThrow();
});

test('a post fills in the placeholders, escapes markdown and pings the role first', () => {
  const post = alertPost({ message: '{author} posted **{title}**\n{url}', roleId: '123' }, { ...item('a'), title: 'Cool_video*', author: 'Oak' });
  expect(post).toBe('<@&123> Oak posted **Cool\\_video\\***\nhttps://example.com/a');
  expect(alertPost({ message: '{url}', roleId: null }, item('a'))).toBe('https://example.com/a');
});

test('only unseen items are posted, at most 3, oldest first', () => {
  const items = ['e', 'd', 'c', 'b', 'a'].map(item);
  expect(newItems({ seen: ['a'] }, items).map(({ id }) => id)).toEqual(['c', 'd', 'e']);
  expect(newItems({ seen: ['e', 'd', 'c', 'b', 'a'] }, items)).toEqual([]);
});

test('what was seen keeps the newest first, without repeats, and stays short', () => {
  expect(seenAfter({ seen: ['b', 'a'] }, ['c', 'b'].map(item))).toEqual(['c', 'b', 'a']);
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
