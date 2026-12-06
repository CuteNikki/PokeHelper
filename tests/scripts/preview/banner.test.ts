import { expect, test } from 'bun:test';

import { createCanvas } from '@napi-rs/canvas';

import { bannerColor } from '../../../src/scripts/preview/banner';

/** A picture in two colors, as a data URL, with white that's left out like Discord does. */
function picture(): string {
  const canvas = createCanvas(40, 40);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 40, 40);
  context.fillStyle = '#3070c0';
  context.fillRect(0, 0, 40, 30);
  context.fillStyle = '#c03030';
  context.fillRect(0, 30, 40, 5);
  return canvas.toDataURL('image/png');
}

test("the banner color is the avatar's main color, not its white, as close as quantize's boxes of colors get", async () => {
  const color = await bannerColor(picture());
  const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  // quantize counts colors in steps of 8 and gives each box's middle
  channels(color!).forEach((value, index) => expect(Math.abs(value - channels('#3070c0')[index]!)).toBeLessThanOrEqual(8));
});

test('a picture that cannot be fetched has no banner color', async () => {
  expect(await bannerColor('data:image/png;base64,')).toBeUndefined();
});
