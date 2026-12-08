import { describe, expect, test } from 'bun:test';
import { GuildFeature, type GuildMember, type PartialGuildMember } from 'discord.js';

import { acceptedRules } from 'utility/welcome/joinRoles';

/** A member with only what acceptedRules looks at. roles counts @everyone, like Discord's cache. */
function member({ pending = false, partial = false, roles = 1, screening = true } = {}) {
  return {
    pending,
    partial,
    roles: { cache: { size: roles } },
    guild: { features: screening ? [GuildFeature.MemberVerificationGateEnabled] : [] },
  } as unknown as GuildMember & PartialGuildMember;
}

describe('acceptedRules', () => {
  test('is true when a cached member stops being pending', () => {
    expect(acceptedRules(member({ pending: true }), member())).toBe(true);
  });

  test("is false for other changes, and while they're still pending", () => {
    expect(acceptedRules(member(), member())).toBe(false);
    expect(acceptedRules(member({ pending: true }), member({ pending: true }))).toBe(false);
  });

  test('without the member from before, only counts members without roles in servers that screen', () => {
    expect(acceptedRules(member({ partial: true }), member())).toBe(true);
    expect(acceptedRules(member({ partial: true }), member({ roles: 2 }))).toBe(false);
    expect(acceptedRules(member({ partial: true }), member({ screening: false }))).toBe(false);
  });
});
