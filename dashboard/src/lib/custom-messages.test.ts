/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import type { WelcomeContent } from 'bot/api';

import { customMessageProblem, MEGABYTE } from './custom-messages';
import { withoutSlots } from './discord/parts';
import { newPicture, setPictureSource, uploadsOf } from './message';

const limits = { name: 50, uploads: 2, uploadSize: 10 * MEGABYTE };
const files = new Map(['a', 'b', 'c'].map((id, index) => [id, { id, name: `${id}.png`, size: (index + 1) * 4 * MEGABYTE }]));
const gallery = (...uploads: string[]): WelcomeContent => ({
  parts: [{ id: 'gallery', type: 'pictures', pictures: uploads.map((upload, index) => newPicture({ upload }, `picture-${index}`)) }],
});
const problem = (content: WelcomeContent, name = 'Rules') => customMessageProblem({ name, channelId: null, content }, files, limits);

describe('customMessageProblem', () => {
  test('lets an empty message be saved, but not one without a name', () => {
    expect(problem({ parts: [] })).toBeNull();
    expect(problem({ parts: [] }, '  ')).toEqual({ message: 'name' });
  });

  test('wants a file or a full link for every picture, as there are no placeholders', () => {
    expect(problem(gallery('a'))).toBeNull();
    expect(problem(gallery(''))).toEqual({ part: 'pictureFile' });
    expect(problem(withoutSlots(setPictureSource(gallery(''), 'picture-0', { url: '{server.banner}' })))).toEqual({ part: 'pictureLink' });
  });

  test('counts a picture that is in it twice once', () => {
    expect(problem(gallery('a', 'a', 'a'))).toBeNull();
    expect(problem(gallery('a', 'b', 'c'))).toEqual({ message: 'uploads', max: 2 });
    expect(problem(gallery('a', 'b'))).toEqual({ message: 'uploadSize', max: 10 });
  });
});

describe('setPictureSource', () => {
  test('changes only that picture, also in a box or beside a text', () => {
    expect(uploadsOf(setPictureSource(gallery('a', 'b'), 'picture-1', { upload: 'c' }))).toEqual(['a', 'c']);
    const beside: WelcomeContent = {
      parts: [
        {
          id: 'box',
          type: 'box',
          color: null,
          spoiler: false,
          blocks: [{ id: 'text', type: 'text', text: 'Hi', accessory: { type: 'picture', picture: newPicture({ upload: '' }, 'beside') } }],
        },
      ],
    };
    expect(uploadsOf(setPictureSource(beside, 'beside', { upload: 'a' }))).toEqual(['a']);
  });

  test('changes nothing when the picture is gone', () => {
    expect(setPictureSource(gallery('a'), 'gone', { upload: 'b' })).toEqual(gallery('a'));
  });
});
