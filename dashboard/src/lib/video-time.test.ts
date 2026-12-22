/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { videoTime } from './video-time';

test('videoTime counts whole seconds, always with two digits', () => {
  expect([0, 7.9, 59.99, 60, 90.5].map(videoTime)).toEqual(['0:00', '0:07', '0:59', '1:00', '1:30']);
});
