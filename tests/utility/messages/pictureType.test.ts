import { describe, expect, test } from 'bun:test';

import { pictureType } from 'utility/messages/pictureType';

const bytes = (text: string) => new Uint8Array(Buffer.from(text, 'latin1'));

describe('pictureType', () => {
  test('knows the pictures Discord shows by what is in them', () => {
    expect(pictureType(bytes('\x89PNG\r\n\x1a\n....'))?.contentType).toBe('image/png');
    expect(pictureType(bytes('\xff\xd8\xff\xe0....'))?.contentType).toBe('image/jpeg');
    expect(pictureType(bytes('GIF89a....'))?.contentType).toBe('image/gif');
    expect(pictureType(bytes('RIFF\x00\x00\x00\x00WEBPVP8 '))?.contentType).toBe('image/webp');
  });

  test('takes nothing else for one', () => {
    for (const other of ['', '<svg xmlns="http://www.w3.org/2000/svg"/>', 'RIFF\x00\x00\x00\x00WAVE', '%PDF-1.7']) expect(pictureType(bytes(other))).toBeNull();
  });
});
