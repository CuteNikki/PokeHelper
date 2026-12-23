import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { useErrorText } from '@/hooks/use-error-text';
import type { ActionResult } from '@/lib/action';

/** How long typing pauses before the search is sent. */
const SEARCH_DELAY = 400;

interface FilteredListOptions<Filter, Answer> {
  loaded: Answer;
  /** What an answer was filtered by. */
  filterOf: (answer: Answer) => Filter;
  find: (filter: Filter, search: string, page: number) => Promise<ActionResult<Answer>>;
}

/** A list the bot sends a page at a time, with a filter and a search. */
export function useFilteredList<Filter, Answer extends { search: string }>({ loaded, filterOf, find }: FilteredListOptions<Filter, Answer>) {
  const errorOf = useErrorText();
  const [answer, setAnswer] = useState(loaded);
  const [search, setSearch] = useState(loaded.search);
  const [isLoading, startLoading] = useTransition();
  const latest = useRef(0);
  // The filter asked for last, which what's typed while its page loads is searched in
  const asked = useRef(filterOf(loaded));

  function load(filter: Filter, text: string, page: number) {
    const ask = ++latest.current;
    asked.current = filter;
    startLoading(async () => {
      const result = await find(filter, text.trim(), page).catch(() => ({ error: 'unavailable' }) as const);
      // An older search that comes back after a newer one isn't shown
      if (ask !== latest.current) return;
      if ('error' in result) {
        asked.current = filterOf(answer);
        toast.error(errorOf(result.error));
      } else setAnswer(result.answer);
    });
  }

  // Searched once typing pauses, from the first page, as what's on the page shown would be others
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function type(text: string) {
    setSearch(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => load(asked.current, text, 1), SEARCH_DELAY);
  }

  /** Another filter, with what's typed, so that isn't searched for again after. */
  function pick(filter: Filter) {
    clearTimeout(timer.current);
    load(filter, search, 1);
  }

  return { answer, search, isLoading, type, pick, turnTo: (page: number) => load(filterOf(answer), answer.search, page) };
}
