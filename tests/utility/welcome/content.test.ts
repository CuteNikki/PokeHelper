import { beforeAll, describe, expect, test } from 'bun:test';

import type { WelcomeText } from 'api/types';

import { getTranslate, initI18Next } from 'utility/i18next';
import { defaultCard } from 'utility/cards/card';
import { blocksOf, mapBlocks } from 'utility/messages/content';
import {
  asWelcomeContent,
  defaultWelcomeContent,
  fillWelcomeContent,
  pictureFrom,
  simpleParts,
  type WelcomeContent,
  withSimpleParts,
} from 'utility/welcome/content';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

beforeAll(() => initI18Next());

const NOW = Date.UTC(2026, 11, 15);
const values: PlaceholderValues = {
  user: { id: '1', name: 'Red', username: 'red', avatar: 'https://cdn.example/a.png', createdAt: 0, joinedAt: NOW, roleIds: [], level: null },
  server: {
    id: '2',
    name: 'Kanto',
    description: null,
    icon: null,
    banner: null,
    ownerId: '3',
    createdAt: 0,
    rulesChannelId: null,
    vanityCode: null,
    boosts: 0,
    boostLevel: 0,
    channels: 1,
    roles: 1,
    emojis: 0,
    memberCount: 5,
  },
  now: NOW,
};
const fill = (content: WelcomeContent) => fillWelcomeContent(content, 'welcome', values, getTranslate('en'));

/** A message with more than /welcome-config has settings for. */
const rich = (): WelcomeContent => ({
  parts: [
    {
      id: 'box',
      type: 'box',
      color: 1,
      spoiler: false,
      blocks: [
        { id: 'a', type: 'pictures', pictures: [pictureFrom('p1', 'https://one.example/1.png'), pictureFrom('p2', 'https://two.example/2.png')] },
        { id: 'b', type: 'text', text: 'First', accessory: null },
        { id: 'c', type: 'divider', line: true, spacing: 'small' },
      ],
    },
    { id: 'd', type: 'text', text: 'Second', accessory: null },
  ],
});
/** A message of blocks on their own. */
const free = (...blocks: WelcomeContent['parts']): WelcomeContent => ({ parts: blocks });

describe('asWelcomeContent', () => {
  test('is the default message for none or anything broken', () => {
    for (const value of [null, undefined, 'text', { blocks: 'none' }]) expect(asWelcomeContent(value)).toEqual(defaultWelcomeContent());
  });

  test('puts a message from before boxes into one, with its color', () => {
    const block: WelcomeText = { id: 'b', type: 'text', text: 'Hi', accessory: null };
    expect(asWelcomeContent({ color: 5, blocks: [block] })).toEqual({ parts: [{ id: 'box', type: 'box', color: 5, spoiler: false, blocks: [block] }] });
    expect(asWelcomeContent({ color: 5, blocks: [] })).toEqual({ parts: [] });
  });
});

describe('simple parts', () => {
  test('reads the default message', () => {
    expect(simpleParts(defaultWelcomeContent())).toEqual({ text: null, thumbnail: '{user.avatar}', image: null, card: null, color: null });
  });

  test('changes only the first of each and keeps the rest', () => {
    const changed = withSimpleParts(rich(), { text: 'New', image: 'https://new.example/n.png', color: null });
    expect(simpleParts(changed)).toEqual({ text: 'New', thumbnail: null, image: 'https://new.example/n.png', card: null, color: null });
    expect(blocksOf(changed).map((block) => block.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(changed.parts[1]).toEqual(rich().parts[1]);
    expect(blocksOf(changed)[0]).toMatchObject({ pictures: [{ source: { url: 'https://new.example/n.png' } }, { id: 'p2' }] });
  });

  test('takes the pictures out with the last one, and adds them under the text', () => {
    const withImage = withSimpleParts(defaultWelcomeContent(), { image: '{server.banner}' });
    expect(blocksOf(withImage).map((block) => block.type)).toEqual(['text', 'pictures']);
    expect(withSimpleParts(withImage, { image: null })).toEqual(defaultWelcomeContent());
  });

  test('taking the thumbnail off a message without a text adds no text', () => {
    const withImage = withSimpleParts(defaultWelcomeContent(), { image: '{server.banner}' });
    const onlyPictures = mapBlocks(withImage, (block) => (block.type === 'text' ? [] : [block]));
    expect(blocksOf(onlyPictures).map((block) => block.type)).toEqual(['pictures']);
    expect(withSimpleParts(onlyPictures, { thumbnail: null })).toEqual(onlyPictures);
  });

  test('adds a card after the image, keeps the image apart from it, and takes it out again', () => {
    const card = defaultCard('HI');
    const withCard = withSimpleParts(defaultWelcomeContent(), { card });
    expect(simpleParts(withCard)).toMatchObject({ image: null, card });
    const both = withSimpleParts(withCard, { image: '{server.banner}' });
    expect(blocksOf(both)[1]).toMatchObject({ pictures: [{ source: { url: '{server.banner}' } }, { source: { card } }] });
    expect(withSimpleParts(withSimpleParts(both, { image: null }), { card: null })).toEqual(defaultWelcomeContent());
  });

  test('changes a card in place, keeping its description', () => {
    const withCard = withSimpleParts(defaultWelcomeContent(), { card: defaultCard('HI') });
    const described = mapBlocks(withCard, (block) => [
      block.type === 'pictures' ? { ...block, pictures: block.pictures.map((picture) => ({ ...picture, description: 'A card' })) } : block,
    ]);
    const other = { ...defaultCard('HI'), layout: 'stack' as const };
    expect(blocksOf(withSimpleParts(described, { card: other }))[1]).toMatchObject({ pictures: [{ description: 'A card', source: { card: other } }] });
  });

  test('puts a text on top of a message without one', () => {
    const pictures = free(blocksOf(rich())[0]!);
    expect(withSimpleParts(pictures, { text: 'Hi' }).parts.map((part) => part.type)).toEqual(['text', 'pictures']);
  });

  test('gives a message without a box one around everything for a color, and adds new parts to the first box', () => {
    const text = blocksOf(rich())[3]!;
    expect(withSimpleParts(free(text), { color: 2 })).toEqual({ parts: [{ id: 'box', type: 'box', color: 2, spoiler: false, blocks: [text] }] });
    expect(withSimpleParts(free(text), { color: null })).toEqual(free(text));
    const added = withSimpleParts({ parts: [...defaultWelcomeContent().parts, text] }, { image: 'https://new.example/n.png' });
    expect(added.parts).toMatchObject([{ type: 'box', blocks: [{ type: 'text' }, { id: 'pictures' }] }, text]);
  });
});

describe('fillWelcomeContent', () => {
  test('writes out the default text and the avatar beside it', () => {
    const { content, unknown, missingPictures } = fill(defaultWelcomeContent());
    const [first] = blocksOf(content);
    expect(first).toMatchObject({ type: 'text', accessory: { picture: { source: { url: 'https://cdn.example/a.png' } } } });
    expect(first?.type === 'text' && first.text).toContain('A wild Red appeared!');
    expect([unknown, missingPictures]).toEqual([[], []]);
  });

  test('leaves out what ends up empty, and says what is wrong', () => {
    const filled = fill(
      free(
        { id: 'a', type: 'text', text: '{server.description}', accessory: null },
        { id: 'b', type: 'text', text: 'Hi {nope}', accessory: { type: 'picture', picture: pictureFrom('p', '{server.icon}') } },
        { id: 'c', type: 'pictures', pictures: [pictureFrom('q', '{server.banner}')] },
      ),
    );
    expect(filled.content.parts).toEqual([{ id: 'b', type: 'text', text: 'Hi {nope}', accessory: null }]);
    expect(filled.unknown).toEqual(['{nope}']);
    expect(filled.missingPictures).toEqual(['{server.icon}', '{server.banner}']);
  });

  test('keeps all texts together within what Discord takes', () => {
    const long = (id: string) => ({ id, type: 'text' as const, text: 'x'.repeat(2500), accessory: null });
    const { content } = fill(free(long('a'), long('b'), long('c')));
    expect(blocksOf(content).map((block) => (block.type === 'text' ? block.text.length : 0))).toEqual([2500, 1500]);
  });

  test('fills in the labels and links of buttons, leaving out one whose link ends up not being one', () => {
    const button = (id: string, label: string, url: string) => ({
      id,
      label,
      emoji: null,
      color: 'secondary' as const,
      action: { type: 'link' as const, url },
    });
    const { content, brokenLinks, unknown } = fill(
      free(
        { id: 'a', type: 'text', text: 'Hi', accessory: { type: 'button', button: button('b1', 'Profile of {user}', 'https://example.com/{user.name}') } },
        { id: 'c', type: 'buttons', buttons: [button('b2', '{server.owner}', 'https://example.com'), button('b3', 'Join', '{server.vanity}')] },
      ),
    );
    expect(content.parts).toEqual([
      { id: 'a', type: 'text', text: 'Hi', accessory: { type: 'button', button: button('b1', 'Profile of Red', 'https://example.com/Red') } },
      { id: 'c', type: 'buttons', buttons: [button('b2', '{server.owner}', 'https://example.com')] },
    ]);
    expect(brokenLinks).toEqual(['{server.vanity}']);
    expect(unknown).toEqual(['{server.owner}']);
  });
});
