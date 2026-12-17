import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';

/**
 * The made-up server's icon and banner for the video guides, a little town on green hills under a morning sky, and its owner's
 * picture, a round friendly face, drawn here as Discord doesn't have them. The town's sizes are in parts of the picture's height, so
 * the square icon and the wide banner match.
 */

/** Discord's sizes: icons are square, banners 16:9. */
export const ICON_SIZE = 256;
export const BANNER = { width: 960, height: 540 };

const SKY = ['#a8d8ff', '#ffe3c2'] as const;
const SUN = '#fff4b8';
const HILLS = [
  { color: '#9ad88a', top: 0.62, rise: 0.08 },
  { color: '#6cc06a', top: 0.74, rise: 0.06 },
];
const WALL = '#fff8ee';
const ROOFS = ['#e8605c', '#5b8def', '#f0a040'];
const DOOR = '#8a5a3c';

/** A house standing on the ground at x, with its roof's color. */
function house(context: SKRSContext2D, x: number, ground: number, size: number, roof: string) {
  const wall = size * 0.8;
  context.fillStyle = WALL;
  context.fillRect(x - wall / 2, ground - wall, wall, wall);
  context.fillStyle = roof;
  context.beginPath();
  context.moveTo(x - size / 2, ground - wall);
  context.lineTo(x, ground - wall - size * 0.55);
  context.lineTo(x + size / 2, ground - wall);
  context.closePath();
  context.fill();
  context.fillStyle = DOOR;
  context.fillRect(x - size * 0.1, ground - size * 0.34, size * 0.2, size * 0.34);
}

/** The town at any size: sky, sun, hills and three houses in the middle. */
function town(width: number, height: number) {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, SKY[0]);
  sky.addColorStop(1, SKY[1]);
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  context.fillStyle = SUN;
  context.beginPath();
  context.arc(width / 2 + height * 0.28, height * 0.26, height * 0.11, 0, Math.PI * 2);
  context.fill();

  const [far, near] = HILLS as [(typeof HILLS)[number], (typeof HILLS)[number]];
  const hill = ({ color, top, rise }: (typeof HILLS)[number]) => {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, height * (top + rise));
    context.quadraticCurveTo(width / 2, height * (top - rise), width, height * (top + rise));
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.closePath();
    context.fill();
  };
  hill(far);
  const size = height * 0.17;
  ROOFS.forEach((roof, index) => house(context, width / 2 + (index - 1) * size * 1.4, height * (far.top + 0.06), size, roof));
  hill(near);
  return canvas.toBuffer('image/png');
}

/** Alex's picture: a round face with rosy cheeks on a warm background. */
export function drawAvatar() {
  const size = ICON_SIZE;
  const canvas = createCanvas(size, size);
  const context = canvas.getContext('2d');
  const background = context.createLinearGradient(0, 0, size, size);
  background.addColorStop(0, '#ffd6e0');
  background.addColorStop(1, '#ffe9c7');
  context.fillStyle = background;
  context.fillRect(0, 0, size, size);
  const circle = (x: number, y: number, radius: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(size * x, size * y, size * radius, 0, Math.PI * 2);
    context.fill();
  };
  circle(0.5, 0.6, 0.34, '#8fd3c1');
  for (const side of [-1, 1]) {
    circle(0.5 + side * 0.12, 0.55, 0.045, '#2b2d42');
    circle(0.5 + side * 0.12 + 0.015, 0.535, 0.015, '#fff');
    circle(0.5 + side * 0.2, 0.66, 0.05, '#f7a1b5');
  }
  context.strokeStyle = '#2b2d42';
  context.lineWidth = size * 0.022;
  context.lineCap = 'round';
  context.beginPath();
  context.arc(size * 0.5, size * 0.64, size * 0.05, 0.15 * Math.PI, 0.85 * Math.PI);
  context.stroke();
  return canvas.toBuffer('image/png');
}

export const drawIcon = () => town(ICON_SIZE, ICON_SIZE);
export const drawBanner = () => town(BANNER.width, BANNER.height);
