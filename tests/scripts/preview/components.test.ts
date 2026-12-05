import { expect, test } from 'bun:test';
import { ComponentType, MessageFlags, type APIStringSelectComponent } from 'discord.js';

import { component, fileSize, messageComponents, waveformWidth } from '../../../src/scripts/preview/components';
import type { Names } from '../../../src/scripts/preview/markdown';

const names: Names = { users: {}, channels: {}, roles: {}, commands: {}, emojis: {}, locale: 'en-GB', timeZone: 'Europe/Berlin' };
const gallery = (count: number) =>
  component(
    { type: ComponentType.MediaGallery, items: Array.from({ length: count }, (_, i) => ({ media: { url: `https://example.com/${i}.png` } })) },
    names,
    {},
  );
/** The gallery's rows in order, by kind. */
const rows = (html: string) => [...html.matchAll(/class="gallery-(wide|pair|four|grid)"/g)].map(([, kind]) => kind);
const pictures = (html: string) => html.match(/<img /g)?.length ?? 0;

test("galleries follow Discord's layouts for each number of pictures", () => {
  expect(gallery(1)).toContain('gallery single');
  expect(gallery(3)).toContain('<div class="gallery-three">');
  expect(gallery(3)).toContain('<div class="gallery-stack">');
  const layouts: Record<number, string[]> = {
    2: ['pair'],
    4: ['four'],
    5: ['pair', 'grid'],
    6: ['grid'],
    7: ['wide', 'grid'],
    8: ['pair', 'grid'],
    9: ['grid'],
    10: ['wide', 'grid'],
  };
  for (const [count, expected] of Object.entries(layouts)) {
    const html = gallery(Number(count));
    expect(rows(html)).toEqual(expected);
    expect(pictures(html)).toBe(Number(count));
  }
});

test("a file's card shows the icon for its kind, its name and its size like Discord", () => {
  const data = `data:application/json;base64,${Buffer.from('x'.repeat(101)).toString('base64')}`;
  const html = component({ type: ComponentType.File, file: { url: 'attachment://your-data.json' } }, names, { 'your-data.json': data });
  expect(html).toContain('<div class="file-name">your-data.json</div>');
  expect(html).toContain('<div class="file-size">101 bytes</div>');
  expect(fileSize(1536)).toBe('1.50 KB');
  expect(fileSize(5 * 1024 * 1024)).toBe('5.00 MB');
});

test('files attached to a message without components show under it, pictures in a gallery, unless something uses them', () => {
  const data = 'data:image/png;base64,AAAA';
  const attachments = { 'a.png': data, 'b.png': data, 'data.zip': 'data:application/zip;base64,aGk=', 'used.png': data };
  const html = messageComponents({ content: 'hi', embeds: [{ image: { url: 'attachment://used.png' } }] }, names, attachments);
  expect(html).toContain('<div class="gallery plain">');
  expect(html.split('<div class="gallery-item">').length - 1).toBe(2);
  expect(html).toContain('<div class="file-name">data.zip</div>');
  expect(messageComponents({ flags: MessageFlags.IsComponentsV2, components: [] }, names, attachments)).toBe('');
});

test('an attached text file shows its text, name and size in whole kilobytes like Discord', () => {
  const notes = `data:text/plain;base64,${Buffer.from('Some <notes>\n').toString('base64')}`;
  const html = messageComponents({ content: 'hi' }, names, { 'notes.txt': notes });
  expect(html).toContain('<pre><code>Some &lt;notes&gt;\n</code></pre>');
  expect(html).toContain('<div class="text-file-name">notes.txt</div><div class="text-file-size">1 KB</div>');
});

test('a spoilered container, gallery picture or attached SPOILER_ file is hidden under a spoiler cover', () => {
  const data = 'data:image/png;base64,AAAA';
  const hiddenBox = component({ type: ComponentType.Container, spoiler: true, components: [] }, names, {});
  expect(hiddenBox).toStartWith('<div class="spoiler-box"><div class="spoiler-warning">Spoiler</div><div class="spoiler-inner"><div class="container"');
  const media = component({ type: ComponentType.MediaGallery, items: [{ media: { url: data } }, { media: { url: data }, spoiler: true }] }, names, {});
  expect(media.split('class="spoiler-box"').length - 1).toBe(1);
  const plain = messageComponents({ content: 'hi' }, names, { 'SPOILER_secret.png': data });
  expect(plain).toContain('<div class="spoiler-box">');
});

test('a sticker sent with a message shows at the size Discord gives stickers', () => {
  expect(messageComponents({ sticker_ids: ['123'] }, names, {})).toContain(
    '<img class="sticker" alt="" src="https://media.discordapp.net/stickers/123.png?size=160">',
  );
});

test('a poll shows its question, answers and time left, outside the components so it can be as wide as Discord makes it', () => {
  const html = messageComponents(
    {
      poll: {
        question: { text: 'Which starter?' },
        answers: [{ poll_media: { text: 'Bulbasaur', emoji: { id: null, name: '🌱' } } }],
        duration: 48,
        allow_multiselect: true,
      },
    },
    names,
    {},
  );
  expect(html).toStartWith('<div class="poll"><div class="poll-question">Which starter?</div><div class="poll-prompt">Select one or more answers</div>');
  expect(html).toContain('<span class="poll-left">1d left</span>');
  expect(html).not.toContain('class="components"');
});

test('a voice message plays in place, its waveform as long as Discord makes it', () => {
  // Four loud samples in a message long enough for 11 bars: the rest stay flat
  const waveform = Buffer.from([255, 255, 255, 255]).toString('base64');
  const body = { flags: MessageFlags.IsVoiceMessage, attachments: [{ id: 0, filename: 'voice-message.ogg', duration_secs: 5.2, waveform }] };
  const html = messageComponents(body, names, { 'voice-message.ogg': 'data:audio/ogg;base64,' });
  expect(html).toContain('<svg class="voice-wave" width="62" height="32"');
  expect(html.match(/height="24" rx/g)).toHaveLength(4);
  expect(html.match(/height="2" rx/g)).toHaveLength(7);
  expect(html).toContain('<div class="voice-length">0:06</div>');
  expect(waveformWidth(0.2)).toBe(38);
  expect(waveformWidth(120)).toBe(290);
});

test('an attached video shows in the gallery with a play button, as an empty box when no frame can be taken from it', () => {
  const html = messageComponents({ content: 'clip' }, names, { 'clip.mp4': 'data:video/mp4;base64,AAAA' });
  expect(html).toContain('<div class="video"><div class="video-blank"></div><div class="video-cover"><div class="video-play">');
});

test('an open select lists its choices, the chosen one with a check, and lines up a choice without an emoji', () => {
  const select: APIStringSelectComponent = {
    type: ComponentType.StringSelect,
    custom_id: 'pick',
    options: [
      { label: 'Charmander', value: '4', description: 'Fire', emoji: { name: '🔥' }, default: true },
      { label: 'Pikachu', value: '25' },
    ],
  };
  const open = component({ type: ComponentType.ActionRow, components: [select] }, names, {}, 'pick');
  expect(open).toContain('<div class="select open">');
  expect(open).toContain('<div class="select-option chosen">');
  expect(open).toContain('<div class="select-option-description">Fire</div>');
  expect(open).toContain('<div class="select-option-text indented">');
  expect(open.match(/class="select-chosen"/g)).toHaveLength(1);
  expect(component(select, names, {})).not.toContain('select-list');
});
