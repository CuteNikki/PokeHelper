import { createCanvas, loadImage } from '@napi-rs/canvas';
import quantize from 'quantize';

/**
 * The color Discord fills a profile's banner with when there's no banner picture or banner color: the first of the 5 colors
 * quantize finds in the avatar, from every 10th pixel that isn't see-through or nearly white. Like Discord's code does it.
 */

const colors = new Map<string, Promise<string | undefined>>();

async function colorOf(src: string): Promise<string | undefined> {
  const response = await fetch(src);
  if (!response.ok) return undefined;
  const image = await loadImage(Buffer.from(await response.arrayBuffer()));
  // Discord draws pictures without a size at 128px
  const canvas = createCanvas(image.width || 128, image.height || 128);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const pixels: quantize.RgbPixel[] = [];
  for (let index = 0; index < canvas.width * canvas.height; index += 10) {
    const [red, green, blue, alpha] = data.subarray(4 * index, 4 * index + 4);
    if (alpha! >= 125 && !(red! > 250 && green! > 250 && blue! > 250)) pixels.push([red!, green!, blue!]);
  }
  const map = quantize(pixels, 5);
  const color = map ? map.palette()[0] : undefined;
  return color ? `#${color.map((value) => value.toString(16).padStart(2, '0')).join('')}` : undefined;
}

/** The banner color for an avatar, worked out once per picture; none when the picture can't be fetched. */
export function bannerColor(avatarSrc: string): Promise<string | undefined> {
  let color = colors.get(avatarSrc);
  if (!color) {
    color = colorOf(avatarSrc).catch(() => undefined);
    colors.set(avatarSrc, color);
  }
  return color;
}
