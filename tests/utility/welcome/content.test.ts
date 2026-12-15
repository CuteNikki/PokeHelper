import { beforeAll, describe, expect, test } from 'bun:test';

import { getTranslate, initI18Next } from 'utility/i18next';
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
  color: 1,
  blocks: [
    { id: 'a', type: 'pictures', pictures: [pictureFrom('p1', 'https://one.example/1.png'), pictureFrom('p2', 'https://two.example/2.png')] },
    { id: 'b', type: 'text', text: 'First', accessory: null },
    { id: 'c', type: 'divider', line: true, spacing: 'small' },
    { id: 'd', type: 'text', text: 'Second', accessory: null },
  ],
});

describe('asWelcomeContent', () => {
  test('is the default message for none or anything broken', () => {
    for (const value of [null, undefined, 'text', { blocks: 'none' }]) expect(asWelcomeContent(value)).toEqual(defaultWelcomeContent());
  });
});

describe('simple parts', () => {
  test('reads the default message', () => {
    expect(simpleParts(defaultWelcomeContent())).toEqual({ text: null, thumbnail: '{user.avatar}', image: null, color: null });
  });

  test('changes only the first of each and keeps the rest', () => {
    const changed = withSimpleParts(rich(), { text: 'New', image: 'https://new.example/n.png', color: null });
    expect(simpleParts(changed)).toEqual({ text: 'New', thumbnail: null, image: 'https://new.example/n.png', color: null });
    expect(changed.blocks.map((block) => block.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(changed.blocks[3]).toEqual(rich().blocks[3]);
    expect(changed.blocks[0]).toMatchObject({ pictures: [{ source: { url: 'https://new.example/n.png' } }, { id: 'p2' }] });
  });

  test('takes the pictures out with the last one, and adds them under the text', () => {
    const withImage = withSimpleParts(defaultWelcomeContent(), { image: '{server.banner}' });
    expect(withImage.blocks.map((block) => block.type)).toEqual(['text', 'pictures']);
    expect(withSimpleParts(withImage, { image: null })).toEqual(defaultWelcomeContent());
  });

  test('puts a text on top of a message without one', () => {
    const pictures: WelcomeContent = { color: null, blocks: [rich().blocks[0]!] };
    expect(withSimpleParts(pictures, { text: 'Hi' }).blocks.map((block) => block.type)).toEqual(['text', 'pictures']);
  });
});

describe('fillWelcomeContent', () => {
  test('writes out the default text and the avatar beside it', () => {
    const { content, unknown, missingPictures } = fill(defaultWelcomeContent());
    expect(content.blocks[0]).toMatchObject({ type: 'text', accessory: { picture: { source: { url: 'https://cdn.example/a.png' } } } });
    expect(content.blocks[0]?.type === 'text' && content.blocks[0].text).toContain('A wild Red appeared!');
    expect([unknown, missingPictures]).toEqual([[], []]);
  });

  test('leaves out what ends up empty, and says what is wrong', () => {
    const filled = fill({
      color: null,
      blocks: [
        { id: 'a', type: 'text', text: '{server.description}', accessory: null },
        { id: 'b', type: 'text', text: 'Hi {nope}', accessory: { type: 'picture', picture: pictureFrom('p', '{server.icon}') } },
        { id: 'c', type: 'pictures', pictures: [pictureFrom('q', '{server.banner}')] },
      ],
    });
    expect(filled.content.blocks).toEqual([{ id: 'b', type: 'text', text: 'Hi {nope}', accessory: null }]);
    expect(filled.unknown).toEqual(['{nope}']);
    expect(filled.missingPictures).toEqual(['{server.icon}', '{server.banner}']);
  });

  test('keeps all texts together within what Discord takes', () => {
    const long = (id: string) => ({ id, type: 'text' as const, text: 'x'.repeat(2500), accessory: null });
    const { content } = fill({ color: null, blocks: [long('a'), long('b'), long('c')] });
    expect(content.blocks.map((block) => (block.type === 'text' ? block.text.length : 0))).toEqual([2500, 1500]);
  });
});
