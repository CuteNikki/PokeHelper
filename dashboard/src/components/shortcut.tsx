'use client';

import { useSyncExternalStore } from 'react';

import { Kbd, KbdGroup } from '@/components/ui/kbd';

/** Whether whoever looks at the page has a Mac, whose shortcuts use ⌘ rather than Ctrl. Not until their browser says so. */
const useIsMac = () =>
  useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => false,
  );

/** The keys of a shortcut with Ctrl, or ⌘ on a Mac, like Ctrl K. */
export function Shortcut({ letter, className }: { letter: string; className?: string }) {
  const isMac = useIsMac();
  return (
    <KbdGroup className={className}>
      <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
      <Kbd>{letter.toUpperCase()}</Kbd>
    </KbdGroup>
  );
}
