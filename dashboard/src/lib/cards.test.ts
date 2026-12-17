import { describe, expect, test } from 'bun:test';

import { switchedOn } from '@/lib/cards';
import type { CardTools } from '@/lib/placeholders';

const line = (text: string, size: number, color: string) => ({ text, size, color, font: 'nunito', weight: 800 });
const card = {
  lines: [line('NEWS', 20, '#111111'), line('{server.name}', 68, '#ffffff'), line('{memberCount}', 30, '#999999')],
  bigNumber: { enabled: false, value: '', label: '', font: 'poppins', weight: 500, color: '#000000' },
};
const tools = {
  starts: { bigNumber: { value: '{memberCount}', label: 'MEMBERS' }, progress: {}, chips: [] },
  options: { fonts: [{ id: 'nunito', name: 'Nunito', weights: [400, 600, 800] }] },
};
const on = (bigNumber: object) =>
  switchedOn(
    'bigNumber',
    { progress: { label: '', value: '' }, chips: { items: [] }, ...card, bigNumber: { ...card.bigNumber, ...bigNumber } } as never,
    tools as unknown as CardTools,
  );

describe('switchedOn', () => {
  test("starts a new part with something to see, in the biggest line's font and color", () => {
    expect(on({})).toMatchObject({ enabled: true, value: '{memberCount}', label: 'MEMBERS', font: 'nunito', color: '#ffffff', labelColor: '#999999' });
  });

  test('keeps a part that was there before as it was', () => {
    expect(on({ value: '7' })).toEqual({ enabled: true });
  });
});
