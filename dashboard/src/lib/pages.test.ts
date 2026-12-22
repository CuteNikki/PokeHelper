import { describe, expect, test } from 'bun:test';

import { pathOnServer } from '@/lib/pages';

describe('pathOnServer', () => {
  test('stays on the same page', () => {
    expect(pathOnServer('/dashboard/1', { serverId: '1' }, '2')).toBe('/dashboard/2');
    expect(pathOnServer('/dashboard/1/leveling/messages', { serverId: '1' }, '2')).toBe('/dashboard/2/leveling/messages');
    expect(pathOnServer('/dashboard/1/commands/7', { serverId: '1', commandId: '7' }, '2')).toBe('/dashboard/2/commands/7');
  });

  test("goes to the list for what the other server doesn't have", () => {
    expect(pathOnServer('/dashboard/1/tags/7', { serverId: '1', tagId: '7' }, '2')).toBe('/dashboard/2/tags');
    expect(pathOnServer('/dashboard/1/tickets/7/8', { serverId: '1', typeId: '8', panelId: '7' }, '2')).toBe('/dashboard/2/tickets');
  });
});
