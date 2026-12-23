import type { ApiErrorCode } from 'bot/api';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { useErrorText } from '@/hooks/use-error-text';

/**
 * An answer about a time, and asking for another one. The address keeps what's shown, so it's there again after opening someone and going
 * back, or for whoever gets the link.
 */
export function useActivity<T>(first: T, find: (query: string) => Promise<{ answer: T } | { error: ApiErrorCode }>) {
  const errorText = useErrorText();
  const [answer, setAnswer] = useState(first);
  const [isLoading, startLoading] = useTransition();
  const latest = useRef(0);

  function load(query: string) {
    const ask = ++latest.current;
    const { pathname } = window.location;
    startLoading(async () => {
      const result = await find(query).catch(() => ({ error: 'unavailable' }) as const);
      // An older one that comes back after a newer one isn't shown
      if (ask !== latest.current) return;
      if ('error' in result) {
        toast.error(errorText(result.error));
        return;
      }
      // Another page may have been opened while waiting, whose address stays
      if (window.location.pathname === pathname) window.history.replaceState(window.history.state, '', `${pathname}${query && `?${query}`}`);
      setAnswer(result.answer);
    });
  }

  return { answer, isLoading, load };
}
