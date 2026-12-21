import { describe, expect, test } from 'bun:test';

import { asRoleChange } from 'api/roleTools';

const change = { action: 'give', roleId: '10000000000000001', target: 'everyone', withRoleId: null };

describe('asRoleChange', () => {
  test('takes what the page sends, and nothing else', () => {
    expect(asRoleChange({ ...change, extra: 1 })).toEqual(change as ReturnType<typeof asRoleChange>);
    const withRole = { ...change, target: 'role', withRoleId: '10000000000000002' };
    expect(asRoleChange(withRole)).toEqual(withRole as ReturnType<typeof asRoleChange>);
  });

  test('refuses changes that make no sense', () => {
    for (const wrong of [
      { action: 'swap' },
      { roleId: null },
      { target: 'nobody' },
      { withRoleId: 'x' },
      { target: 'role' },
      { action: 'take', target: 'none' },
    ]) {
      expect(() => asRoleChange({ ...change, ...wrong })).toThrow();
    }
  });
});
