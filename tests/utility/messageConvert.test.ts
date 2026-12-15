import { describe, expect, test } from 'bun:test';
import { ButtonStyle, ComponentType, SeparatorSpacingSize, type APIEmbed } from 'discord.js';

import { blocksOf, type MessageContent, type Part } from 'utility/messages/content';
import { convertMessage, isDiscordFile, splitText, suggestName, type MessageSource } from 'utility/messages/convert';

const source = (parts: Partial<MessageSource>): MessageSource => ({
  content: '',
  attachments: [],
  embeds: [],
  components: [],
  fromBot: true,
  hasExtras: false,
  ...parts,
});
const convert = (parts: Partial<MessageSource>) => convertMessage(source(parts), [{ id: '123456789012345678', name: 'ours', animated: false }]);
const embed = (value: APIEmbed) => convert({ embeds: [value] });
/** Parts without the random IDs of them and what's in them. */
const plain = (parts: Part[]) => JSON.parse(JSON.stringify(parts, (key, value: unknown) => (key === 'id' ? undefined : value))) as unknown[];
/** The blocks of a message, wherever they are. */
const flat = (content: MessageContent) => plain(blocksOf(content));
const box = (blocks: unknown[], color: number | null = null, spoiler = false) => ({ type: 'box', color, spoiler, blocks });
const text = (value: string, accessory: unknown = null) => ({ type: 'text', text: value, accessory });
const picture = (url: string, description: string | null = null, spoiler = false) => ({ source: { url }, description, spoiler });
const CDN = 'https://cdn.discordapp.com/attachments/1/2/a.png?ex=1';

describe('embeds', () => {
  test('turns all parts into blocks, with the thumbnail beside the text and the footer last', () => {
    const { content, lost } = embed({
      color: 0x3b4cca,
      author: { name: 'Staff', url: 'https://example.com/staff' },
      title: 'Rules',
      url: 'https://example.com',
      description: 'Be kind.',
      fields: [
        { name: 'One', value: 'First', inline: true },
        { name: '\u200b', value: 'No name' },
      ],
      thumbnail: { url: 'https://example.com/logo.png' },
      image: { url: CDN },
      footer: { text: 'Thanks' },
      timestamp: '2026-01-01T00:00:00.000Z',
    });
    expect(plain(content.parts)).toEqual([
      box(
        [
          text('-# [Staff](https://example.com/staff)\n### [Rules](https://example.com)\nBe kind.', {
            type: 'picture',
            picture: picture('https://example.com/logo.png'),
          }),
          text('**One**\nFirst\n\nNo name'),
          { type: 'pictures', pictures: [picture(CDN)] },
          text('-# Thanks • <t:1767225600:f>'),
        ],
        0x3b4cca,
      ),
    ]);
    expect(lost.size).toBe(0);
  });

  test('puts each in a box of its own, after the text of the message', () => {
    const { content } = convert({ content: 'Hello', embeds: [{ description: 'A', color: 1 }, { description: 'B' }] });
    expect(plain(content.parts)).toEqual([text('Hello'), box([text('A')], 1), box([text('B')])]);
  });

  test('joins the pictures of embeds with the same link, which Discord shows as one', () => {
    const url = 'https://example.com';
    const image = (name: string) => ({ url: `https://example.com/${name}.png` });
    const { content } = convert({
      embeds: [
        { url, title: 'Album', image: image('a') },
        { url, image: image('b') },
      ],
    });
    expect(plain(content.parts)).toEqual([
      box([
        text('### [Album](https://example.com)'),
        { type: 'pictures', pictures: [picture('https://example.com/a.png'), picture('https://example.com/b.png')] },
      ]),
    ]);
  });

  test("leaves out the previews of links, which a member's embeds always are", () => {
    const link = 'https://example.com/post';
    expect(plain(convert({ content: link, embeds: [{ url: link, title: 'Post' }], fromBot: false }).content.parts)).toEqual([text(link)]);
  });

  test('names the icons it leaves out', () => {
    expect([...embed({ description: 'A', footer: { text: 'B', icon_url: CDN } }).lost]).toEqual(['icons']);
  });

  test('splits a text longer than a block can be, and keeps the thumbnail on the first part', () => {
    const { content } = embed({ description: `${'a'.repeat(3000)}\n${'b'.repeat(1090)}`, thumbnail: { url: 'https://example.com/a.png' } });
    expect(blocksOf(content).map((block) => block.type === 'text' && [block.text.length, Boolean(block.accessory)])).toEqual([
      [3000, true],
      [1090, false],
    ]);
  });
});

describe('pictures', () => {
  test('takes attached pictures with their description and spoiler, and names other files', () => {
    const { content, lost } = convert({
      attachments: [
        { url: CDN, content_type: 'image/png', description: 'A map', spoiler: true },
        { url: CDN.replace('.png', '.pdf'), content_type: 'application/pdf', description: null, spoiler: false },
      ],
    });
    expect(plain(content.parts)).toEqual([{ type: 'pictures', pictures: [picture(CDN, 'A map', true)] }]);
    expect([...lost]).toEqual(['files']);
  });

  test("takes an attached picture only once when it's shown in an embed", () => {
    const { content } = convert({
      attachments: [{ url: CDN, description: null, spoiler: false }],
      embeds: [{ description: 'A', image: { url: CDN.replace('ex=1', 'ex=2') } }],
    });
    expect(blocksOf(content).map((block) => block.type)).toEqual(['text', 'pictures']);
  });

  test("uses Discord's copy of one the builder can't link, and never any other address", () => {
    const proxy = 'https://images-ext-1.discordapp.net/external/x/http/example.com/a.png';
    expect(flat(embed({ image: { url: 'http://example.com/a.png', proxy_url: proxy } }).content)).toEqual([{ type: 'pictures', pictures: [picture(proxy)] }]);
    const other = embed({ image: { url: 'http://192.168.0.1/a.png', proxy_url: 'https://192.168.0.1/a.png' } });
    expect(other.content.parts).toEqual([]);
    expect([...other.lost]).toEqual(['pictures']);
  });

  test("knows Discord's own file links", () => {
    expect(isDiscordFile(CDN)).toBe(true);
    expect(isDiscordFile('https://media.discordapp.net/a.png')).toBe(true);
    expect(isDiscordFile('https://cdn.discordapp.com.example.com/a.png')).toBe(false);
    expect(isDiscordFile('https://example.com/cdn.discordapp.com/a.png')).toBe(false);
    expect(isDiscordFile('http://cdn.discordapp.com/a.png')).toBe(false);
  });
});

describe('components', () => {
  const link = { type: ComponentType.Button as const, style: ButtonStyle.Link as const, url: 'https://example.com/a' };

  test('keeps link buttons and names the ones only their bot can answer', () => {
    const { content, lost } = convert({
      content: 'Roles',
      components: [
        {
          type: ComponentType.ActionRow,
          components: [
            { ...link, label: 'Website', emoji: { id: '123456789012345678', name: 'ours' } },
            { ...link, emoji: { id: '999999999999999999', name: 'theirs' } },
            { type: ComponentType.Button, style: ButtonStyle.Primary, custom_id: 'x', label: 'Get role' },
          ],
        },
      ],
    });
    const button = (label: string, emoji: string | null) => ({ label, emoji, color: 'secondary', action: { type: 'link', url: link.url } });
    expect(plain(content.parts)).toEqual([
      text('Roles'),
      { type: 'buttons', buttons: [button('Website', '<:ours:123456789012345678>'), button('example.com', null)] },
    ]);
    expect([...lost]).toEqual(['controls']);
  });

  test('copies a message made of components block by block', () => {
    const { content } = convert({
      components: [
        {
          type: ComponentType.Container,
          accent_color: 0xff0000,
          components: [
            {
              type: ComponentType.Section,
              components: [
                { type: ComponentType.TextDisplay, content: 'A' },
                { type: ComponentType.TextDisplay, content: 'B' },
              ],
              accessory: { type: ComponentType.Thumbnail, media: { url: 'https://example.com/a.png' }, description: 'Logo' },
            },
            { type: ComponentType.Separator, divider: false, spacing: SeparatorSpacingSize.Small },
            { type: ComponentType.MediaGallery, items: [{ media: { url: 'https://example.com/b.png' } }] },
          ],
        },
      ],
    });
    expect(plain(content.parts)).toEqual([
      box(
        [
          text('A\nB', { type: 'picture', picture: picture('https://example.com/a.png', 'Logo') }),
          { type: 'divider', line: false, spacing: 'small' },
          { type: 'pictures', pictures: [picture('https://example.com/b.png')] },
        ],
        0xff0000,
      ),
    ]);
  });
});

test('keeps a box a spoiler', () => {
  const { content, lost } = convert({
    components: [
      {
        type: ComponentType.Container,
        spoiler: true,
        components: [{ type: ComponentType.MediaGallery, items: [{ media: { url: 'https://example.com/b.png' } }] }],
      },
    ],
  });
  expect(plain(content.parts)).toEqual([box([{ type: 'pictures', pictures: [picture('https://example.com/b.png')] }], null, true)]);
  expect(lost.size).toBe(0);
});

test('has no parts when nothing can be copied', () => {
  const { content, lost } = convert({ hasExtras: true });
  expect(content.parts).toEqual([]);
  expect([...lost]).toEqual(['extras']);
});

test('splits a text without lines where it has to', () => {
  expect(splitText('abcdef', 4)).toEqual(['abcd', 'ef']);
  expect(splitText('ab\ncdef', 4)).toEqual(['ab', 'cdef']);
});

test('suggests the heading as the name of a copy, or else the first line, in plain text', () => {
  const name = (parts: Partial<MessageSource>) => suggestName(convert(parts).content);
  expect(name({ content: 'Read this, <@&1>!', embeds: [{ author: { name: 'Staff' }, title: 'Server **rules**', url: 'https://example.com' }] })).toBe(
    'Server rules',
  );
  expect(name({ content: '<@&1>\n**Hello**   there\nMore' })).toBe('Hello there');
  expect(name({ embeds: [{ image: { url: CDN } }] })).toBe('');
  expect(name({ content: 'a'.repeat(80) }).length).toBeLessThanOrEqual(50);
});
