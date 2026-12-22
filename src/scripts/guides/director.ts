import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { FrameLocator, Locator, Page } from 'playwright-core';

import { nameIn, previewChannelIn, type GuideLanguage, type GuideName } from './world';

/**
 * What a guide's steps are made of, played in the dashboard inside a frame: a caption above the page, a drawn pointer that moves to what's
 * clicked, and a camera that comes closer to the part of the page a step is about, so it stays readable when the video is shown small.
 */

/** The size of the page in the video, in CSS pixels, and of the caption strip above it, as the player's controls are under it. */
export const STAGE = { width: 1280, height: 720, caption: 88 };

/** A caption in every language. */
export type Caption = Record<GuideLanguage, string>;

/** How long the camera and the pointer take to move, in milliseconds, and how long a click takes to show. */
const MOVE = 700;
const CLICK = 450;
/** How long a caption stays before the next step at least, in milliseconds per word, so it can be read. */
const READ_PER_WORD = 280;
const READ_LEAST = 1200;
/** How fast text is typed, in milliseconds per character. */
const TYPING = 55;
/** How often and how long to wait for something to stop moving, in milliseconds. */
const SETTLE = 100;
const SETTLE_TRIES = 30;
/** How much of the screen what's looked at fills at most. */
const FIT = 0.92;

/** The little of an element in the page that's used here, as the bot's code has no types for a browser's. */
interface PageElement {
  getBoundingClientRect: () => { x: number; y: number; width: number; height: number; top: number; bottom: number };
  scrollIntoView: (options: { block: 'center'; behavior: 'smooth' }) => void;
  ownerDocument: { documentElement: { clientHeight: number }; elementFromPoint: (x: number, y: number) => PageElement | null };
  contains: (other: PageElement) => boolean;
}

/** Where an element is in its frame, before the camera moves it. Like the next one, it runs in the page, so uses nothing from here. */
const boxIn = (element: PageElement) => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};
/** Whether a click at a point of the frame would reach the element, and not something over it or beside it. */
const hits = (element: PageElement, [x, y]: [number, number]) => {
  const hit = element.ownerDocument.elementFromPoint(x, y);
  return hit !== null && element.contains(hit);
};
/** Scroll an element to the middle of its frame, unless it's already all in it. */
const scrollTo = (element: PageElement) => {
  const { top, bottom } = element.getBoundingClientRect();
  if (top < 0 || bottom > element.ownerDocument.documentElement.clientHeight) element.scrollIntoView({ block: 'center', behavior: 'smooth' });
};

type Messages = Record<string, unknown>;
const messagesOf = (language: GuideLanguage) =>
  JSON.parse(readFileSync(join(import.meta.dir, '..', '..', '..', 'dashboard', 'src', 'i18n', 'messages', `${language}.json`), 'utf8')) as Messages;

export class Director {
  readonly frame: FrameLocator;
  private readonly messages: Messages;
  /** Where the camera is: how close, and the top left corner of what it shows, in the page's own pixels. */
  private camera = { zoom: 1, x: 0, y: 0 };

  constructor(
    readonly page: Page,
    readonly language: GuideLanguage,
  ) {
    this.frame = page.frameLocator('iframe');
    this.messages = messagesOf(language);
  }

  /** A text of the dashboard in the guide's language, by its key in its messages, so a step finds a button by what it says. */
  t(key: string): string {
    const text = key.split('.').reduce<unknown>((at, part) => (at as Messages | undefined)?.[part], this.messages);
    if (typeof text !== 'string') throw new Error(`The dashboard has no text ${key}`);
    return text;
  }

  button = (key: string, options: { exact?: boolean } = { exact: true }) => this.frame.getByRole('button', { name: this.t(key), ...options });
  /** A section of the page, by the key of its heading. */
  region = (key: string) => this.frame.getByRole('region', { name: this.t(key), exact: true });
  combobox = (key: string, within?: Locator) => (within ?? this.frame).getByRole('combobox', { name: this.t(key), exact: true });
  textbox = (key: string, within?: Locator) => (within ?? this.frame).getByRole('textbox', { name: this.t(key), exact: true });
  /** The dialog that's open. */
  dialog = () => this.frame.getByRole('dialog');
  /** One of the guide's own texts in its language, like what's typed. */
  in = (text: Caption) => text[this.language];
  /** A channel's, role's or the server's name on the made-up server, in the guide's language. */
  name = (name: GuideName) => nameIn(this.language, name);
  /** One of the previews' usual channels' names, like general, in the guide's language. */
  channel = (channel: Parameters<typeof previewChannelIn>[1], english: string) => previewChannelIn(this.language, channel, english);

  /** Show a caption, and wait until it can be read. */
  async say(caption: Caption) {
    const text = caption[this.language];
    await this.page.evaluate(`caption(${JSON.stringify(text)})`);
    await this.page.waitForTimeout(Math.max(READ_LEAST, text.split(/\s+/).length * READ_PER_WORD));
  }

  wait = (ms: number) => this.page.waitForTimeout(ms);

  /** Where something is in the page inside the frame, without the camera. */
  private boxOf = (target: Locator) => target.evaluate(boxIn);

  /** Where something is once it stopped moving, like while the page scrolls smoothly or a bar comes in below. */
  private async settledBox(target: Locator) {
    let box = await this.boxOf(target);
    for (let tries = 0; tries < SETTLE_TRIES; tries++) {
      await this.wait(SETTLE);
      const now = await this.boxOf(target);
      if (now.x === box.x && now.y === box.y && now.width === box.width && now.height === box.height) return now;
      box = now;
    }
    return box;
  }

  /** The point of something a click goes to: a little to the left of the middle of wide things, like where a label starts. */
  private clickPoint = (box: { x: number; y: number; width: number; height: number }): [number, number] => [
    box.x + Math.min(box.width / 2, box.width * 0.3 + 40),
    box.y + box.height / 2,
  ];

  /**
   * Bring something into the frame and the camera to it: scrolled to the middle of the page if it's out of sight, then shown at `zoom`
   * with it as near the middle as the page's edges allow. Zoom 1 shows the whole page again.
   */
  async look(target: Locator | null, zoom = 1.5) {
    if (target) await target.evaluate(scrollTo);
    const box = target ? await this.settledBox(target) : null;
    // No closer than the whole of it fits, with a little room around it
    if (box) zoom = Math.max(1, Math.min(zoom, (STAGE.width * FIT) / box.width, (STAGE.height * FIT) / box.height));
    const center = box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: STAGE.width / 2, y: STAGE.height / 2 };
    const clamp = (value: number, size: number) => Math.min(Math.max(value, 0), size - size / zoom);
    this.camera = {
      zoom,
      x: clamp(center.x - STAGE.width / zoom / 2, STAGE.width),
      y: clamp(center.y - STAGE.height / zoom / 2, STAGE.height),
    };
    await this.page.evaluate(`aim(${JSON.stringify(this.camera)})`);
    await this.wait(MOVE);
  }

  /** Where a point of the page is in the video, with the camera and under the caption. */
  private onScreen(x: number, y: number) {
    return { x: (x - this.camera.x) * this.camera.zoom, y: STAGE.caption + (y - this.camera.y) * this.camera.zoom };
  }

  /** Move the pointer to something, then click it, like someone would. */
  async click(target: Locator, { look = true }: { look?: boolean } = {}) {
    // Within what it's in too, like an option far down a list
    await target.scrollIntoViewIfNeeded();
    if (look) await this.keepInView(target);
    await this.page.evaluate(`point(${JSON.stringify(this.onScreen(...this.clickPoint(await this.settledBox(target))))})`);
    await this.wait(MOVE);
    // Where it is now, in case something moved it while the pointer went there
    const inFrame = this.clickPoint(await this.settledBox(target));
    if (!(await target.evaluate(hits, inFrame))) throw new Error(`Something else is where ${String(target)} is, which a click would reach`);
    const point = this.onScreen(...inFrame);
    // And on the screen, as the browser shows it through the camera, in case the two ever disagree
    const shown = await target.boundingBox();
    const isShown = shown && point.x >= shown.x && point.x <= shown.x + shown.width && point.y >= shown.y && point.y <= shown.y + shown.height;
    if (!isShown) throw new Error(`${String(target)} isn't shown where the camera puts it`);
    await this.page.evaluate(`point(${JSON.stringify(point)})`);
    await this.page.evaluate(`tap(${JSON.stringify(point)})`);
    await this.page.mouse.click(point.x, point.y);
    await this.wait(CLICK);
  }

  /** Keep the camera where it is if the thing is in what it shows, or move it there, as close as it is now. */
  private async keepInView(target: Locator) {
    const box = await this.settledBox(target);
    const view = { width: STAGE.width / this.camera.zoom, height: STAGE.height / this.camera.zoom };
    const inside =
      box.y >= 0 &&
      box.y + box.height <= STAGE.height &&
      box.x >= this.camera.x &&
      box.x + box.width <= this.camera.x + view.width &&
      box.y >= this.camera.y &&
      box.y + box.height <= this.camera.y + view.height;
    if (!inside) await this.look(target, this.camera.zoom);
  }

  /** Type into what has the focus, a key at a time. */
  async type(text: string) {
    await this.page.keyboard.type(text, { delay: TYPING });
  }

  async press(key: string) {
    await this.page.keyboard.press(key);
    await this.wait(CLICK);
  }

  /** Pick an option from a select or a searchable list: open it, then click the option. */
  async pick(select: Locator, option: string) {
    await this.click(select);
    await this.click(this.frame.getByRole('option', { name: option, exact: true }));
  }

  /** Save, with the bar it's in in view first, as it comes in at the bottom only once something changed. */
  async save() {
    const save = this.button('common.save');
    await save.waitFor();
    await this.look(save, 1.3);
    await this.click(save);
  }

  /** Add an option with a picker that takes several, like roles, then close it, as it stays open for more. */
  async add(picker: Locator, option: string) {
    await this.pick(picker, option);
    await this.press('Escape');
  }

  /** Open the message editor's examples and start from one, by the key of its name. */
  async example(key: string, within = this.region('editor.message')) {
    await this.click(within.getByRole('button', { name: this.t('editor.examples'), exact: true }));
    // Its name is followed by what it's like
    await this.click(this.frame.getByRole('menuitem', { name: new RegExp(`^${this.t(key)} `) }));
  }

  /** Turn a switch, by the key of its label. */
  async toggle(key: string, within?: Locator) {
    await this.click((within ?? this.frame).getByRole('switch', { name: this.t(key), exact: true }));
  }
}

/** The page around the frame: the caption strip, the stage the camera moves in, and the pointer, in the theme's colors. */
export function stagePage(src: string, dark: boolean, font: string) {
  const colors = dark ? { strip: '#14151f', text: '#f4f5fa', line: '#2a2c3d' } : { strip: '#ffffff', text: '#191b2e', line: '#e3e5ef' };
  return `<!DOCTYPE html><html><head><style>
@font-face { font-family: Caption; src: url(data:font/ttf;base64,${font}); }
* { box-sizing: border-box; }
body { margin: 0; overflow: clip; background: ${colors.strip}; }
#stage { position: relative; width: ${STAGE.width}px; height: ${STAGE.height}px; overflow: clip; }
#camera { transform-origin: 0 0; transition: transform ${MOVE}ms cubic-bezier(0.4, 0, 0.2, 1); }
iframe { display: block; border: 0; width: ${STAGE.width}px; height: ${STAGE.height}px; }
#caption { height: ${STAGE.caption}px; display: grid; place-items: center; padding: 0 48px; border-bottom: 1px solid ${colors.line};
  color: ${colors.text}; font: 26px/1.25 Caption, sans-serif; text-align: center; transition: opacity 180ms; }
#pointer { position: fixed; left: 0; top: 0; width: 28px; pointer-events: none; z-index: 2; opacity: 0;
  transition: transform ${MOVE}ms cubic-bezier(0.4, 0, 0.2, 1), opacity 300ms; filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.35)); }
#tap { position: fixed; width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 50%; pointer-events: none; z-index: 1;
  background: ${dark ? 'rgb(255 255 255 / 0.4)' : 'rgb(60 70 200 / 0.3)'}; opacity: 0; }
</style></head><body>
<div id="caption"></div>
<div id="stage"><div id="camera"><iframe src="${src}"></iframe></div></div>
<div id="tap"></div>
<svg id="pointer" viewBox="0 0 24 24"><path d="M5 2.5 19.5 13l-6.6 1.1-3.7 6.4z" fill="#fff" stroke="#16172a" stroke-width="1.5" stroke-linejoin="round"/></svg>
<script>
const strip = document.getElementById('caption');
window.caption = (text) => {
  strip.style.opacity = 0;
  setTimeout(() => { strip.textContent = text; strip.style.opacity = 1; }, 180);
};
window.aim = ({ zoom, x, y }) => {
  document.getElementById('camera').style.transform = 'scale(' + zoom + ') translate(' + -x + 'px, ' + -y + 'px)';
};
const arrow = document.getElementById('pointer');
window.point = ({ x, y }) => {
  arrow.style.opacity = 1;
  // The tip of the arrow is at its top left
  arrow.style.transform = 'translate(' + (x - 6) + 'px, ' + (y - 3) + 'px)';
};
window.tap = ({ x, y }) => {
  const tap = document.getElementById('tap');
  tap.style.left = x + 'px';
  tap.style.top = y + 'px';
  tap.animate([{ opacity: 1, transform: 'scale(0.3)' }, { opacity: 0, transform: 'scale(1.4)' }], ${CLICK});
};
</script></body></html>`;
}

/** Find the element a step means in the frame, waiting until it's there. */
export const ready = async (target: Locator) => {
  await target.waitFor();
  return target;
};
