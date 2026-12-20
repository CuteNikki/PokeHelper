import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

import { SECOND } from 'utility/duration';

/** How long a site gets to answer. */
const TIMEOUT = 10 * SECOND;
/** The most read of an answer, more than any feed needs. */
const MAX_SIZE = 2 * 1024 * 1024;
/** For pages, which are bigger than feeds, like a YouTube channel's, read once to find its ID. */
export const MAX_PAGE_SIZE = 8 * 1024 * 1024;
const MAX_REDIRECTS = 3;
/** Sites like Reddit refuse requests without a name. */
const USER_AGENT = 'PokeHelper/1.0 (Discord bot; social alerts)';

/** Why a feed couldn't be read. */
export class FetchError extends Error {}

/** Whether an address is the internet's, not a private network's, the machine's own or a reserved one. */
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a = 0, b = 0] = address.split('.').map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (isIP(address) === 6) {
    const lower = address.toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower)?.[1];
    if (mapped) return isPublicAddress(mapped);
    return !(lower === '::' || lower === '::1' || /^f[cd]/.test(lower) || /^fe[89ab]/.test(lower) || lower.startsWith('ff'));
  }
  return false;
}

/** Refuse addresses that aren't the internet's, so a feed's address can't reach the server's own network. */
async function checkUrl(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new FetchError(`Not a web address: ${url.protocol}`);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map(({ address }) => address);
  if (addresses.length === 0 || !addresses.every(isPublicAddress)) throw new FetchError(`Not a public address: ${url.hostname}`);
}

/** The body of an answer as text, up to a size: past it, what came so far when `partial`, else an error. */
async function readUpTo(response: Response, host: string, maxSize: number, partial: boolean): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = (await reader.read()) as { done: true; value?: undefined } | { done: false; value: Uint8Array };
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxSize) {
      await reader.cancel();
      if (!partial) throw new FetchError(`${host} sent too much`);
      return text + decoder.decode(value.subarray(0, value.byteLength - (size - maxSize)), { stream: true });
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Read a page of the internet as text, refusing private addresses also after redirects, and giving up when it's slow or too big.
 * @param partial Whether only the start is read of what's too big, like of a feed with years of episodes, which has the newest first.
 */
export async function fetchText(address: string, headers: Record<string, string> = {}, maxSize = MAX_SIZE, partial = false): Promise<string> {
  let url = new URL(address);
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    await checkUrl(url);
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, ...headers },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    if (!response.ok) throw new FetchError(`${url.hostname} answered ${response.status}`);
    if (!partial && Number(response.headers.get('content-length') ?? 0) > maxSize) throw new FetchError(`${url.hostname} sent too much`);
    return readUpTo(response, url.hostname, maxSize, partial);
  }
  throw new FetchError(`Too many redirects from ${address}`);
}
