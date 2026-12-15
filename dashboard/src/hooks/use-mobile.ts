import { useSyncExternalStore } from 'react';

// Tailwind's md, where the sidebar becomes a sheet
const MOBILE = '(width < 48rem)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(MOBILE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export const useIsMobile = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MOBILE).matches,
    () => false,
  );
