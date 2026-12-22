import { describe, expect, test } from 'bun:test';

import { findServers } from 'api/publicServers';
import type { PublicServer } from 'api/types';

const server = (name: string, members: number): PublicServer => ({ id: name, name, icon: null, address: null, members, boards: ['leveling'] });
const SERVERS = [server('Kanto Café', 50), server('The Kanto Club', 900), server('Mekanto', 5000), server('Johto', 20)];
const namesFor = (search: string) => findServers(SERVERS, search).servers.map(({ name }) => name);

describe('findServers', () => {
  test('names that start with it come first, then words, then the rest', () => {
    expect(namesFor('kanto')).toEqual(['Kanto Café', 'The Kanto Club', 'Mekanto']);
  });
  test('ignores case, accents and spaces around it', () => {
    expect(namesFor(' CAFE ')).toEqual(['Kanto Café']);
  });
  test('without a search, the biggest come first', () => {
    expect(namesFor('')).toEqual(['Mekanto', 'The Kanto Club', 'Kanto Café', 'Johto']);
  });
  test('says how many there are when it shows only some', () => {
    const many = Array.from({ length: 45 }, (_, index) => server(`Server ${index}`, index));
    const { servers, total } = findServers(many, 'server');
    expect(servers).toHaveLength(20);
    expect(total).toBe(45);
  });
});
