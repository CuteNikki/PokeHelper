import { beforeAll, describe, expect, test } from 'bun:test';
import { loadImage } from '@napi-rs/canvas';

import { asCard } from 'api/cards';
import { ApiError } from 'api/error';

import { type Card, CARD_SIZE, defaultCard } from 'utility/cards/card';
import { cardBannerOf, drawCards, hasCards } from 'utility/cards/message';
import { cardPresets, presetOf } from 'utility/cards/presets';
import { renderCard } from 'utility/cards/render';
import { resolveCard } from 'utility/cards/resolve';
import { isPublicAddress } from 'utility/cards/safeFetch';
import { getTranslate, initI18Next } from 'utility/i18next';
import type { Content, Block } from 'utility/messages/types';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

beforeAll(() => initI18Next());

const values: PlaceholderValues = {
  user: { id: '1', name: 'Red', username: 'red', avatar: 'https://cdn.example/a.png', createdAt: 0, joinedAt: 0, roleIds: [], level: null },
  server: {
    id: '2',
    name: 'Kanto',
    description: null,
    icon: null,
    banner: 'https://cdn.example/banner.png',
    ownerId: '3',
    createdAt: 0,
    rulesChannelId: null,
    vanityCode: null,
    boosts: 0,
    boostLevel: 0,
    channels: 1,
    roles: 1,
    emojis: 0,
    memberCount: 151,
  },
  now: 0,
};
const t = () => getTranslate('en');
const words = { label: 'WELCOME', member: 'Member #{memberCount}' };

/** A card that loads no pictures, so drawing it needs no network. */
const offline = (card: Card): Card => ({ ...card, background: { ...card.background, type: 'gradient' }, avatar: { ...card.avatar, enabled: false } });

describe('cards', () => {
  test('every preset is a card the API takes', () => {
    for (const preset of cardPresets(words)) expect(asCard(structuredClone(preset.card))).toEqual(preset.card);
  });

  test('the API refuses what the designer cannot make', () => {
    const card = defaultCard('WELCOME');
    expect(() => asCard({ ...card, avatar: { ...card.avatar, size: 9999 } })).toThrow(ApiError);
    expect(() => asCard({ ...card, lines: [{ ...card.lines[0]!, font: 'comic-sans' }] })).toThrow(ApiError);
    // Bebas Neue only has one weight
    expect(() => asCard({ ...card, lines: [{ ...card.lines[0]!, font: 'bebas-neue', weight: 700 }] })).toThrow(ApiError);
    expect(() => asCard({ ...card, background: { ...card.background, image: 'url', url: 'not a link' } })).toThrow(ApiError);
  });

  test('fill in the lines as plain text and leave out empty ones', () => {
    const card = { ...defaultCard('WELCOME'), lines: [...defaultCard('WELCOME').lines, { ...defaultCard('WELCOME').lines[1]!, text: '{server.description}' }] };
    const resolved = resolveCard(card, values, t(), null);
    expect(resolved.lines.map((line) => line.text)).toEqual(['WELCOME', 'Red', '@red']);
    expect([resolved.width, resolved.height]).toEqual([CARD_SIZE.width, CARD_SIZE.height]);
  });

  test("draw a member's blurred avatar without a banner, or the gradient", () => {
    const card = defaultCard('WELCOME');
    expect(resolveCard(card, values, t(), null).background).toMatchObject({ imageUrl: values.user.avatar, blur: 28 });
    expect(resolveCard(card, values, t(), 'https://cdn.example/b.png').background).toMatchObject({ imageUrl: 'https://cdn.example/b.png', blur: 0 });
    const gradient = { ...card, background: { ...card.background, fallback: 'gradient' as const } };
    expect(resolveCard(gradient, values, t(), null).background.imageUrl).toBeNull();
    const server = { ...card, background: { ...card.background, image: 'url' as const, url: '{server.banner}' } };
    expect(resolveCard(server, values, t(), null).background.imageUrl).toBe(values.server.banner);
  });

  test('draw a PNG of the card size', async () => {
    const png = await renderCard(resolveCard(offline(cardPresets(words)[3]!.card), values, t(), null));
    const image = await loadImage(png);
    expect([image.width, image.height]).toEqual([CARD_SIZE.width, CARD_SIZE.height]);
  });

  test('draw the cards of a message as its uploads', async () => {
    const content: Content<Block> = {
      parts: [
        { id: 'pics', type: 'pictures', pictures: [{ id: 'p1', source: { card: offline(defaultCard('WELCOME')) }, description: null, spoiler: false }] },
        { id: 'text', type: 'text', text: 'Hi', accessory: null },
      ],
    };
    expect(hasCards(content)).toBe(true);
    const drawn = await drawCards(content, values, t(), null);
    expect(hasCards(drawn.content)).toBe(false);
    expect(drawn.content.parts[0]).toMatchObject({ pictures: [{ id: 'p1', source: { upload: 'card-p1' } }] });
    expect(drawn.files.get('card-p1')?.name).toBe('card.png');
  });
});

describe('isPublicAddress', () => {
  test('refuse addresses that only the server can reach', () => {
    for (const address of ['127.0.0.1', '10.1.2.3', '192.168.0.1', '169.254.169.254', '172.20.0.1', '::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1'])
      expect(isPublicAddress(address)).toBe(false);
  });

  test('take public ones', () => {
    for (const address of ['1.1.1.1', '162.159.128.233', '2606:4700::1111']) expect(isPublicAddress(address)).toBe(true);
  });
});

describe('presetOf', () => {
  test('finds the preset of a card whatever its words, and none for a changed look', () => {
    const [frosted, nightSky] = cardPresets({ label: 'WELCOME', member: 'Member #{memberCount}' });
    expect(presetOf(frosted!.card)).toBe('frosted');
    expect(presetOf({ ...nightSky!.card, lines: nightSky!.card.lines.map((line) => ({ ...line, text: 'Hallo' })) })).toBe('nightSky');
    expect(presetOf({ ...frosted!.card, layout: 'stack' })).toBeNull();
    // As the database gives it back, with its fields in another order
    const reordered = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(reordered)
        : value && typeof value === 'object'
          ? Object.fromEntries(
              Object.entries(value)
                .reverse()
                .map(([key, each]) => [key, reordered(each)]),
            )
          : value;
    expect(presetOf(reordered(nightSky!.card) as Card)).toBe('nightSky');
  });
});

describe('cardBannerOf', () => {
  test('asks for the banner in a size Discord has', async () => {
    const sizes: number[] = [];
    const user = {
      id: 'sized',
      fetch: () => Promise.resolve(user),
      bannerURL: (options: { size: number }) => (sizes.push(options.size), 'https://cdn.example/b.png'),
    };
    expect(await cardBannerOf(user as never)).toBe('https://cdn.example/b.png');
    // The only sizes Discord's CDN takes; others throw before anything is asked
    expect([16, 32, 64, 128, 256, 512, 1024, 2048, 4096]).toContain(sizes[0]!);
    expect(sizes[0]).toBeGreaterThanOrEqual(CARD_SIZE.width);
  });

  test("keeps a member's banner for a while instead of asking Discord every time", async () => {
    let fetched = 0;
    const user = { id: 'kept', fetch: () => (fetched++, Promise.resolve(user)), bannerURL: () => 'https://cdn.example/k.png' };
    await cardBannerOf(user as never);
    expect(await cardBannerOf(user as never)).toBe('https://cdn.example/k.png');
    expect(fetched).toBe(1);
  });
});
