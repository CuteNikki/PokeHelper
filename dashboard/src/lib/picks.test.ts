import { describe, expect, test } from 'bun:test';

import { PICKABLE, picksCookie, PRESETS, readPicks } from '@/lib/picks';

const valueOf = (cookie: string) => /^picks=([^;]*)/.exec(cookie)?.[1];

describe('picks', () => {
  test('come back out of the cookie, in the order of the catalog', () => {
    expect(readPicks(valueOf(picksCookie(['tickets', 'counting'])))).toEqual(['counting', 'tickets']);
  });

  test('leave out what cannot be picked', () => {
    expect(readPicks('counting.pokedex.constructor.')).toEqual(['counting']);
    expect(readPicks(undefined)).toEqual([]);
  });

  test('delete the cookie once there are none', () => {
    expect(picksCookie([])).toContain('max-age=0');
  });

  test.each(PRESETS.map(({ key, slugs }) => [key, slugs] as const))('the list %s only has what can be picked', (_, slugs) => {
    expect(slugs.filter((slug) => !PICKABLE.some((entry) => entry.slug === slug))).toEqual([]);
  });
});
