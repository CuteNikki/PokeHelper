import { SECOND } from 'utility/duration';
import { downloadPublic, FetchError } from 'utility/publicFetch';

export { FetchError };

/** How long a site gets to answer, redirects included. */
const TIMEOUT = 10 * SECOND;
/** The most read of an answer, more than any feed needs. */
const MAX_SIZE = 2 * 1024 * 1024;
/** For pages, which are bigger than feeds, like a YouTube channel's, read once to find its ID. */
export const MAX_PAGE_SIZE = 8 * 1024 * 1024;
/** Sites like Reddit refuse requests without a name. */
const USER_AGENT = 'PokeHelper/1.0 (Discord bot; social alerts)';
const HTTP_OK = { from: 200, to: 299 };

/**
 * Read a page of the internet as text, only from public addresses, also after redirects, and giving up when it's slow or too big.
 * @param partial Whether only the start is read of what's too big, like of a feed with years of episodes, which has the newest first.
 */
export async function fetchText(address: string, headers: Record<string, string> = {}, maxSize = MAX_SIZE, partial = false): Promise<string> {
  const answer = await downloadPublic(address, { headers: { 'User-Agent': USER_AGENT, ...headers }, maxBytes: maxSize, timeout: TIMEOUT, partial });
  if (answer.status < HTTP_OK.from || answer.status > HTTP_OK.to) throw new FetchError(`${answer.url.hostname} answered ${answer.status}`);
  // Cut off in the middle of a letter when partial, which comes out as a replacement character at the end
  return new TextDecoder().decode(answer.body);
}
