import { useSyncExternalStore } from 'react';

const subscribeNever = () => () => {};

/** Whether the page has hydrated, before which what only the browser knows, like its theme or time zone, isn't in the server's HTML. */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
