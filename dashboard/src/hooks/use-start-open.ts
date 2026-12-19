import { useEffect } from 'react';

import { NEW_SEARCH } from '@/lib/pages';

/**
 * Whether a dialog for something new starts open, as the page was opened from a quick action, and takes that off the address, so going back
 * or reloading doesn't open it again.
 */
export function useStartOpen(startOpen: boolean | undefined, isFull: boolean) {
  useEffect(() => {
    if (!startOpen) return;
    const address = new URL(window.location.href);
    address.searchParams.delete(NEW_SEARCH);
    window.history.replaceState(window.history.state, '', address);
  }, [startOpen]);
  return Boolean(startOpen) && !isFull;
}
