/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { guideAt } from '@/lib/docs';

describe('guideAt', () => {
  test("a feature's pages open its guide", () => {
    expect(guideAt('/dashboard/123/leveling')).toBe('leveling');
    expect(guideAt('/dashboard/123/giveaways/abc')).toBe('giveaways');
    expect(guideAt('/dashboard/123/farewell')).toBe('welcome');
  });

  test('other pages open their own guide, or the one about the dashboard', () => {
    expect(guideAt('/dashboard/123/cases/4')).toBe('moderation');
    expect(guideAt('/dashboard/123/role-tools')).toBe('role-tools');
    expect(guideAt('/dashboard/me/birthday')).toBe('birthdays');
    expect(guideAt('/dashboard/me/feedback/abc')).toBe('feedback');
    expect(guideAt('/dashboard/123')).toBe('dashboard');
    expect(guideAt('/dashboard/123/history')).toBe('dashboard');
    expect(guideAt('/dashboard/me/privacy')).toBe('dashboard');
    // Not what every object has
    expect(guideAt('/dashboard/123/constructor')).toBe('dashboard');
  });

  test('the admin pages have none', () => {
    expect(guideAt('/dashboard/admin')).toBeNull();
    expect(guideAt('/dashboard/admin/123')).toBeNull();
  });
});
