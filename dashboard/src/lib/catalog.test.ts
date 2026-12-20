/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import english from '@/i18n/messages/en.json';
import { CATALOG_ENTRIES, CATALOG_GROUPS } from '@/lib/catalog';
import { FEATURES, guideFor } from '@/lib/docs';
import { FEATURE_GROUPS, SIDEBAR_GROUPS } from '@/lib/pages';

/** The catalog's slugs of a group, in its order. */
const slugsOf = (group: string) => CATALOG_ENTRIES.filter((entry) => entry.group === group).map(({ slug }) => slug);
/** Whether a list is in the same order as it is in another. */
const inOrderOf = (list: string[], order: string[]) => list.every((slug, index) => index === 0 || order.indexOf(list[index - 1]!) <= order.indexOf(slug));

describe('the catalog', () => {
  test('the docs and the Features menu list every guide of it, in its groups and order', () => {
    expect(FEATURES.map(({ label }) => label)).toEqual(CATALOG_GROUPS);
    for (const { label, guides } of FEATURES) {
      expect(guides.map(({ slug }) => slug as string)).toEqual(
        CATALOG_ENTRIES.filter((entry) => entry.group === label && entry.guide !== false).map(({ slug }) => slug),
      );
    }
  });

  test("the dashboard's pages are in its groups and order", () => {
    for (const { label, pages } of FEATURE_GROUPS) {
      const slugs = pages.map((page) => guideFor(page.feature).slug as string);
      expect(slugs.every((slug) => slugsOf(label).includes(slug))).toBe(true);
      expect(inOrderOf(slugs, slugsOf(label))).toBe(true);
    }
    for (const { label, pages } of SIDEBAR_GROUPS) {
      const slugs = pages.map((entry) => ('page' in entry ? guideFor(entry.page.feature).slug : entry.other.slug) as string);
      expect(slugs.every((slug) => slugsOf(label).includes(slug))).toBe(true);
      expect(inOrderOf(slugs, slugsOf(label))).toBe(true);
    }
  });

  test('every group has a name', () => {
    for (const group of CATALOG_GROUPS) expect(english.docs.groups[group]).toBeString();
  });
});
