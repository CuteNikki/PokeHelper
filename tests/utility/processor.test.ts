import { describe, expect, test } from 'bun:test';

import { processorName } from 'utility/processor';

describe('processorName', () => {
  test.each([
    ['13th Gen Intel(R) Core(TM) i5-13500', 'Intel Core i5-13500'],
    ['AMD Ryzen 7 9800X3D 8-Core Processor', 'AMD Ryzen 7 9800X3D'],
    ['Intel(R) Xeon(R) CPU E5-2680 v4 @ 2.40GHz', 'Intel Xeon E5-2680 v4'],
    ['AMD Ryzen 5 5600G with Radeon Graphics', 'AMD Ryzen 5 5600G'],
    ['Neoverse-N1', 'Neoverse-N1'],
  ])('%p is %p', (model, expected) => {
    expect(processorName(model)).toBe(expected);
  });
});
