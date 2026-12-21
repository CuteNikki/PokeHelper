import { beforeAll, describe, expect, test } from 'bun:test';
import { loadImage } from '@napi-rs/canvas';

import { asCard } from 'api/cards';
import { cardsAnswer } from 'api/cardsAnswer';
import { asDraftInput, asSlotContentInput } from 'api/content';
import { ApiError } from 'api/error';

import { type Card, CARD_KINDS, CARD_SIZE, CARD_SIZE_IDS, CARD_SIZES, defaultCard } from 'utility/cards/card';
import { cardBannerOf, cardPermissions, drawCards, hasCards, withoutCards } from 'utility/cards/message';
import { cardPresets, presetOf } from 'utility/cards/presets';
import { renderCard } from 'utility/cards/render';
import { resolveCard } from 'utility/cards/resolve';
import { cardWords } from 'utility/cards/words';
import { getTranslate, initI18Next } from 'utility/i18next';
import type { Block, Content, Picture } from 'utility/messages/types';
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

/** A card as it was saved before it had the parts besides its lines. */
const withoutParts = (card: Card): unknown =>
  Object.fromEntries(Object.entries(card).filter(([key]) => !['size', 'progress', 'chips', 'bigNumber', 'corner'].includes(key)));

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

  test('a progress bar reads its numbers as the language writes them', () => {
    const card = defaultCard('WELCOME');
    const counted: Card = { ...card, progress: { ...card.progress, enabled: true, source: 'numbers', value: '{memberCount}', max: '2000' } };
    const big = { ...values, server: { ...values.server, memberCount: 1234 } };
    for (const language of ['en', 'de']) expect(resolveCard(counted, big, getTranslate(language), null).progress.fraction).toBeCloseTo(0.617);
    // A number typed in is read as written, also in German
    const typed: Card = { ...counted, progress: { ...counted.progress, value: '0.5', max: '1' } };
    expect(resolveCard(typed, big, getTranslate('de'), null).progress.fraction).toBeCloseTo(0.5);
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

  test('fill in the new parts, and complete a card saved before they existed', () => {
    const card = defaultCard('WELCOME');
    const leveled = { ...values, user: { ...values.user, level: 2, xp: 0 } };
    const resolved = resolveCard(
      {
        ...(withoutParts(card) as object),
        progress: { ...card.progress, enabled: true, source: 'numbers', value: '{memberCount}', max: '302', label: '{memberCount} of 302' },
        chips: { ...card.chips, enabled: true, items: ['{server.name}', '{server.description}'] },
        bigNumber: { ...card.bigNumber, enabled: true, value: '{memberCount}', label: 'members' },
      } as Card,
      leveled,
      t(),
      null,
    );
    expect(resolved.progress).toMatchObject({ enabled: true, label: '151 of 302', fraction: 0.5 });
    // An empty chip is left out
    expect(resolved.chips.items).toEqual(['Kanto']);
    expect(resolved.bigNumber).toMatchObject({ value: '151', label: 'members' });
    expect(resolved.corner.enabled).toBe(false);
  });

  test("a level bar shows the way to the next level, and the avatar can be the server's", () => {
    const card = { ...defaultCard('WELCOME'), progress: { ...defaultCard('WELCOME').progress, enabled: true } };
    // Level 1 takes 100 XP, level 2 another 255, so 50 XP into it is a bit under a fifth of the way
    const fraction = (xp: number) => resolveCard(card, { ...values, user: { ...values.user, xp } }, t(), null).progress.fraction;
    expect(fraction(0)).toBe(0);
    expect(fraction(100 + 50)).toBeGreaterThan(0);
    expect(fraction(100 + 50)).toBeLessThan(1);
    const server = { ...card, avatar: { ...card.avatar, image: 'serverIcon' as const } };
    expect(resolveCard(server, { ...values, server: { ...values.server, icon: 'https://cdn.example/i.png' } }, t(), null).avatar.url).toBe(
      'https://cdn.example/i.png',
    );
  });

  test('a bigger card has bigger parts, and a square one has the avatar above the text', () => {
    const card = defaultCard('WELCOME');
    const wide = resolveCard(card, values, t(), null);
    const square = resolveCard({ ...card, size: 'square' }, values, t(), null);
    expect([square.width, square.height]).toEqual([CARD_SIZES.square.width, CARD_SIZES.square.height]);
    expect(square.avatar.size).toBeGreaterThan(wide.avatar.size);
    expect(square.lines[1]!.size).toBeGreaterThan(wide.lines[1]!.size);
    expect(square.layout).toBe('stack');
    expect(resolveCard({ ...card, size: 'tall' }, values, t(), null).layout).toBe('row');
  });

  test('the API refuses parts the designer cannot make', () => {
    const card = defaultCard('WELCOME');
    expect(() => asCard({ ...card, size: 'huge' })).toThrow(ApiError);
    expect(() => asCard({ ...card, chips: { ...card.chips, items: ['a', 'b', 'c', 'd', 'e'] } })).toThrow(ApiError);
    expect(() => asCard({ ...card, corner: { ...card.corner, enabled: true, image: 'url', url: 'nope' } })).toThrow(ApiError);
    expect(() => asCard({ ...card, bigNumber: { ...card.bigNumber, size: 9999 } })).toThrow(ApiError);
    // A card saved before the parts existed gets them
    expect(asCard(withoutParts(card))).toEqual(card);
  });

  test('every look of every message is a card the API takes, and draws in every size', async () => {
    for (const kind of CARD_KINDS) {
      for (const preset of cardPresets(cardWords(kind, t()))) {
        expect(asCard(structuredClone(preset.card))).toEqual(preset.card);
        expect(presetOf(preset.card, cardWords(kind, t()))).toBe(preset.id);
      }
    }
    const levelUp = cardPresets(cardWords('levelUp', t()))[0]!.card;
    for (const size of CARD_SIZE_IDS) {
      const image = await loadImage(await renderCard(resolveCard(offline({ ...levelUp, size }), values, t(), null)));
      expect([image.width, image.height]).toEqual([CARD_SIZES[size].width, CARD_SIZES[size].height]);
    }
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

  test('leave out only the cards where the bot cannot attach files', () => {
    const picture = (id: string, source: Picture['source']): Picture => ({ id, source, description: null, spoiler: false });
    const card = { card: defaultCard('WELCOME') };
    const link = { url: 'https://cdn.example/a.png' };
    const content: Content<Block> = {
      parts: [
        { id: 'cards', type: 'pictures', pictures: [picture('c1', card)] },
        { id: 'both', type: 'pictures', pictures: [picture('c2', card), picture('l', link)] },
        { id: 'text', type: 'text', text: 'Hi', accessory: { type: 'picture', picture: picture('c3', card) } },
      ],
    };
    expect(cardPermissions(content)).toEqual(['AttachFiles']);
    const left = withoutCards(content);
    expect(left.parts).toEqual([
      { id: 'both', type: 'pictures', pictures: [picture('l', link)] },
      { id: 'text', type: 'text', text: 'Hi', accessory: null },
    ]);
    expect(cardPermissions(left)).toEqual([]);
  });

  test('are taken in custom messages and announcements, at most as many as a message has files', () => {
    const gallery = (id: string, count: number) => ({
      id,
      type: 'pictures',
      pictures: Array.from({ length: count }, (_, index) => ({ id: `${id}${index}`, source: { card: defaultCard('HI') }, description: null, spoiler: false })),
    });
    const draft = asDraftInput(new Set());
    expect(draft({ parts: [gallery('a', 1)] }).parts).toHaveLength(1);
    expect(() => draft({ parts: [gallery('a', 6), gallery('b', 5)] })).toThrow(ApiError);
    const slots = (hasCards: boolean) => asSlotContentInput({ slots: [], defaultTexts: [], hasMember: true, hasCards });
    expect(slots(true)({ parts: [gallery('a', 1)] }).parts).toHaveLength(1);
    // Like the messages of tickets
    expect(() => slots(false)({ parts: [gallery('a', 1)] })).toThrow(ApiError);
  });

  test('a custom message is offered nothing about a member', () => {
    const { options, presets } = cardsAnswer(['custom'], t());
    expect(options.avatarImages).not.toContain('user');
    expect(options.images).not.toContain('userBanner');
    expect(options.progressSources).toEqual(['numbers']);
    for (const { card } of presets.custom) {
      expect(JSON.stringify(card)).not.toContain('{user.');
      expect(options.avatarImages).toContain(card.avatar.image);
      expect(options.images).toContain(card.background.image);
    }
  });
});

describe('presetOf', () => {
  test('finds the preset of a card whatever its words, and none for a changed look', () => {
    const presets = cardPresets(words);
    const frosted = presets.find((each) => each.id === 'frosted')!;
    const nightSky = presets.find((each) => each.id === 'nightSky')!;
    expect(presetOf(frosted.card, words)).toBe('frosted');
    expect(presetOf({ ...nightSky.card, lines: nightSky.card.lines.map((line) => ({ ...line, text: 'Hallo' })) }, words)).toBe('nightSky');
    expect(presetOf({ ...frosted.card, layout: 'stack' }, words)).toBeNull();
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
    expect(presetOf(reordered(nightSky.card) as Card, words)).toBe('nightSky');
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

describe('cardStarts', () => {
  const t = () => getTranslate('en');

  test('has something to say for every part, which its kind of message can have', () => {
    for (const kind of CARD_KINDS) {
      const { starts, options } = cardsAnswer([kind], t());
      const { progress, bigNumber, chips } = starts[kind];
      expect(options.progressSources).toContain(progress.source);
      expect(chips.length).toBeLessThanOrEqual(options.maxChips);
      const card = defaultCard('');
      const started: Card = {
        ...card,
        progress: { ...card.progress, ...progress, enabled: true },
        bigNumber: { ...card.bigNumber, ...bigNumber, enabled: true },
        chips: { ...card.chips, items: chips, enabled: true },
      };
      expect(asCard(started)).toEqual(started);
      expect([progress.label, bigNumber.value, bigNumber.label, ...chips].every(Boolean)).toBe(true);
    }
  });
});
