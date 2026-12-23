import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { DiscordLimits } from 'utility/discordLimits';
import { componentsOf, downloadFiles, isNote, postOf, sortFiles } from 'utility/modmail/content';
import { webhookName } from 'utility/modmail/webhook';

const file = (name: string, size = 100, contentType: string | null = 'image/png') => ({
  name,
  size,
  contentType,
  spoiler: false,
  url: `https://cdn.discordapp.com/${name}`,
});

describe('isNote', () => {
  test('is a message starting with //', () => {
    expect(isNote('// only for us')).toBe(true);
    expect(isNote('  //also')).toBe(true);
  });

  test('is not one with a link or slashes in it', () => {
    expect(isNote('https://example.com')).toBe(false);
    expect(isNote('look // here')).toBe(false);
    expect(isNote('')).toBe(false);
  });
});

describe('sortFiles', () => {
  test('leaves out what no longer fits, but takes smaller ones after it', () => {
    const { files, tooBig } = sortFiles([file('a.png', 60), file('b.png', 50), file('c.png', 40)], 100);
    expect(files.map(({ name }) => name)).toEqual(['a.png', 'c.png']);
    expect(tooBig.map(({ name }) => name)).toEqual(['b.png']);
  });

  test('gives files with the same name different ones', () => {
    const { files } = sortFiles([file('image.png'), file('image.png'), file('image.png')]);
    expect(new Set(files.map(({ name }) => name)).size).toBe(3);
  });

  test('makes names safe to refer to, also ones with nothing left of them', () => {
    const { files } = sortFiles([file('mein bild (1).png'), file('')]);
    for (const { name } of files) expect(name).toMatch(/^[\w.-]+$/);
  });

  test('keeps spoilers hidden, which only the start of a name does in a message without components', () => {
    const hidden = { ...file('SPOILER_image.png'), spoiler: true };
    const { files } = sortFiles([hidden, hidden, { ...file('image.png'), spoiler: true }, file('image.png')]);
    expect(files.map(({ name }) => name)).toEqual(['SPOILER_image.png', 'SPOILER_2-image.png', 'SPOILER_3-image.png', 'image.png']);
  });

  test('tells pictures and videos from other files', () => {
    const { files } = sortFiles([file('a.png'), file('b.mp4', 1, 'video/mp4'), file('c.pdf', 1, 'application/pdf'), file('d', 1, null)]);
    expect(files.map(({ media }) => media)).toEqual([true, true, false, false]);
  });

  test("lists pictures Discord can't show", () => {
    const { files } = sortFiles([file('a.svg', 1, 'image/svg+xml'), file('b.tiff', 1, 'image/tiff'), file('c.jpg', 1, 'image/jpeg; charset=binary')]);
    expect(files.map(({ media }) => media)).toEqual([false, false, true]);
  });
});

describe('postOf', () => {
  const passed = (text: string) => ({ text, files: [] });

  test('is written like the member wrote it, under the line above', () => {
    expect(postOf(passed('Hi'), null)).toEqual({ content: 'Hi' });
    expect(postOf(passed('Hi'), '-# Reply')).toEqual({ content: '-# Reply\nHi' });
  });

  test('is made of components when it is longer than a bot can write', () => {
    expect('content' in postOf(passed('a'.repeat(2000)), null)).toBe(true);
    expect('components' in postOf(passed('a'.repeat(2001)), null)).toBe(true);
    expect('components' in postOf(passed('a'.repeat(1999)), '-# Reply')).toBe(true);
  });
});

describe('componentsOf', () => {
  test('gives the line above up when the text needs all the room', () => {
    const texts = (length: number) => componentsOf({ text: 'a'.repeat(length), files: [] }, '-# Alex').components.length;
    expect(texts(DiscordLimits.messageTextLength - 7)).toBe(2);
    expect(texts(DiscordLimits.messageTextLength)).toBe(1);
  });

  test('shows every file', () => {
    const { files } = sortFiles([file('a.png'), file('a.png'), file('b.pdf', 1, 'application/pdf')]);
    const shown = JSON.stringify(componentsOf({ text: '', files }, null).components.map((component) => component.toJSON()));
    for (const { name } of files) expect(shown).toContain(`attachment://${name}`);
  });
});

describe('downloadFiles', () => {
  const answer = (response: Response) =>
    spyOn(globalThis, 'fetch').mockImplementation(Object.assign(() => Promise.resolve(response), { preconnect: fetch.preconnect }));
  afterEach(() => spyOn(globalThis, 'fetch').mockRestore());

  test('has what is in the file, under the name it is shown by', async () => {
    answer(new Response('picture'));
    const [upload] = await downloadFiles(sortFiles([file('my file.png')]).files);
    expect(upload).toEqual({ name: 'my_file.png', attachment: Buffer.from('picture') });
  });

  test("throws instead of taking an error's text for the file", () => {
    answer(new Response('This content is no longer available.', { status: 404 }));
    expect(downloadFiles(sortFiles([file('a.png')]).files)).rejects.toThrow('404');
  });
});

describe('webhookName', () => {
  test('breaks up the names Discord refuses, whatever their case', () => {
    expect(webhookName('Discord Fan')).not.toMatch(/discord/i);
    expect(webhookName('xCLYDEx')).not.toMatch(/clyde/i);
    expect(webhookName('Alex')).toBe('Alex');
  });

  test('is never longer than Discord takes', () => {
    expect(webhookName('discord'.repeat(20)).length).toBeLessThanOrEqual(80);
  });
});
