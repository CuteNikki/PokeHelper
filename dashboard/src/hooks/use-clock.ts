import { useEffect, useState } from 'react';

const MINUTE = 60_000;

/** The time, to the minute, for what changes while a page is open, like whether something still runs. */
export function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE);
    return () => clearInterval(timer);
  }, []);
  return now;
}
