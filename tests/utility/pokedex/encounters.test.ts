import { expect, test } from 'bun:test';

import type { ApiEncounter } from 'utility/pokedex/api';
import { gamePage, placesByGame } from 'utility/pokedex/encounters';
import { setPokedexData } from 'utility/pokedex/names';

const version = (name: string, id: number) => ({ name, url: `https://pokeapi.co/api/v2/version/${id}/` });
const method = (name: string) => ({ name, url: `https://pokeapi.co/api/v2/encounter-method/1/` });

const encounters: ApiEncounter[] = [
  {
    location_area: { name: 'viridian-forest-area', url: '' },
    version_details: [
      {
        version: version('red', 1),
        max_chance: 5,
        encounter_details: [
          { min_level: 3, max_level: 3, chance: 4, method: method('walk') },
          { min_level: 5, max_level: 5, chance: 1, method: method('walk') },
        ],
      },
      { version: version('sword', 34), max_chance: 870, encounter_details: [{ min_level: 10, max_level: 60, chance: 870, method: method('overworld') }] },
    ],
  },
  {
    location_area: { name: 'kanto-route-2-area', url: '' },
    version_details: [{ version: version('red', 1), max_chance: 20, encounter_details: [{ min_level: 2, max_level: 4, chance: 20, method: method('surf') }] }],
  },
];

test('groups the places by game, newest first, with the best chances first and the levels of all ways together', () => {
  setPokedexData({ versionOrder: { red: 1001, sword: 8020 } });
  expect(placesByGame(encounters)).toEqual([
    { version: 'sword', sightings: [{ name: 'viridian-forest-area', methods: ['overworld'], minLevel: 10, maxLevel: 60, chance: 100 }] },
    {
      version: 'red',
      sightings: [
        { name: 'kanto-route-2-area', methods: ['surf'], minLevel: 2, maxLevel: 4, chance: 20 },
        { name: 'viridian-forest-area', methods: ['walk'], minLevel: 3, maxLevel: 5, chance: 5 },
      ],
    },
  ]);
});

test("goes by PokéAPI's numbers for games without an order", () => {
  setPokedexData({});
  expect(placesByGame(encounters).map((game) => game.version)).toEqual(['sword', 'red']);
});

test('games that fit in a select are all shown, more are paged around the one shown with the games next to the page', () => {
  const games = (count: number) => Array.from({ length: count }, (_, index) => `game-${index}`);
  expect(gamePage(games(25), 'game-24')).toEqual({ games: games(25), newer: null, older: null });

  const many = games(27);
  // The newest page, with the next older game to go on
  expect(gamePage(many, 'game-0')).toEqual({ games: many.slice(0, 23), newer: null, older: 'game-23' });
  // Picking that one opens the older page, with the game before it to go back
  expect(gamePage(many, 'game-23')).toEqual({ games: many.slice(23), newer: 'game-22', older: null });
  // A game that isn't there is on the first page
  expect(gamePage(many, 'gone').games[0]).toBe('game-0');
});
