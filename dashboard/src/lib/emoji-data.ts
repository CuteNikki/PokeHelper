'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * The newest emoji version Twemoji has pictures for, which is what Discord shows them as. Newer ones would have no picture, so they
 * aren't offered.
 */
export const EMOJI_VERSION = 15;
/** Where the site serves Emojibase's list of emoji from, rather than a CDN. */
export const EMOJI_DATA = '/emoji-data';
/** Emojibase's group of skin tones and hair styles, which are parts of other emoji rather than ones of their own. */
const COMPONENT_GROUP = 2;

export interface StandardEmoji {
  emoji: string;
  /** Its name in the page's language. */
  label: string;
  tags: string[];
  /** The short names Discord knows it by, like `heart`, which are English in every language. */
  shortcodes: string[];
  /** Emojibase's group, like smileys or flags. */
  group: number;
}

interface EmojibaseEmoji {
  hexcode: string;
  emoji: string;
  label: string;
  tags?: string[];
  group?: number;
  version: number;
}

const loaded = new Map<string, StandardEmoji[]>();
const loading = new Set<string>();
const listeners = new Set<() => void>();

async function load(locale: string) {
  if (loaded.has(locale) || loading.has(locale)) return;
  loading.add(locale);
  try {
    const [all, shortcodes] = await Promise.all([
      fetch(`${EMOJI_DATA}/${locale}/data.json`).then((response) => response.json() as Promise<EmojibaseEmoji[]>),
      fetch(`${EMOJI_DATA}/en/shortcodes.json`).then((response) => response.json() as Promise<Record<string, string | string[]>>),
    ]);
    // Ones without a group, like the letters of flags, aren't emoji of their own either
    const emojis = all.filter((emoji) => emoji.group !== undefined && emoji.group !== COMPONENT_GROUP && emoji.version <= EMOJI_VERSION);
    loaded.set(
      locale,
      emojis.map(({ hexcode, emoji, label, tags, group }) => ({
        emoji,
        label,
        tags: tags ?? [],
        shortcodes: [shortcodes[hexcode] ?? []].flat(),
        group: group ?? 0,
      })),
    );
    for (const listener of listeners) listener();
  } finally {
    loading.delete(locale);
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The standard emoji, named in a language, or null until they're loaded. They're only loaded once they're wanted, as the list is big. */
export function useStandardEmojis(locale: string, wanted: boolean): StandardEmoji[] | null {
  const emojis = useSyncExternalStore(
    subscribe,
    () => loaded.get(locale) ?? null,
    () => null,
  );
  useEffect(() => {
    // A failed load is tried again the next time they're wanted
    if (wanted) load(locale).catch(() => {});
  }, [locale, wanted]);
  return emojis;
}
