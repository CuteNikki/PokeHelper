import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import type { IncomingHttpHeaders } from 'node:http';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';

/**
 * Downloads from a link someone typed in, like a card's background or a feed. The bot fetching any link would let them reach what only
 * the server can, like http://169.254.169.254 or its own API, so only http(s) is taken, every address has to be public, it's checked on
 * the address that's really connected to (so DNS can't swap it after the check), each redirect is checked again, and the size and the
 * time are limited.
 */

const MAX_REDIRECTS = 3;
const REDIRECTS = { from: 300, to: 399 };

/** Why a link couldn't be read. */
export class FetchError extends Error {}

/** IPv4 ranges that aren't public, by their first two numbers. */
function isPrivateV4(a: number, b: number) {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    // Carrier-grade NAT
    (a === 100 && b >= 64 && b <= 127) ||
    // Link-local, where cloud servers answer with their secrets
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    // Multicast and reserved
    a >= 224
  );
}

// IPv6 goes by what's allowed: only global unicast (2000::/3), without the ranges that lead to or carry an IPv4 address or are for examples
const globalUnicastV6 = new BlockList();
globalUnicastV6.addSubnet('2000::', 3, 'ipv6');
const nonPublicV6 = new BlockList();
// Teredo, documentation and 6to4
nonPublicV6.addSubnet('2001::', 32, 'ipv6');
nonPublicV6.addSubnet('2001:db8::', 32, 'ipv6');
nonPublicV6.addSubnet('2002::', 16, 'ipv6');

/** Whether an address is the internet's, not a private network's, the machine's own or a reserved one. */
export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a = 0, b = 0] = address.split('.').map(Number);
    return !isPrivateV4(a, b);
  }
  if (version !== 6) return false;
  const lower = address.toLowerCase();
  // An IPv4 address written as IPv6, dotted (::ffff:1.2.3.4) or in hex (::ffff:102:304, which URL turns it into), goes by the IPv4 one
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (dotted) return isPublicAddress(dotted[1]!);
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower);
  if (hex) {
    const high = Number.parseInt(hex[1]!, 16);
    const low = Number.parseInt(hex[2]!, 16);
    return isPublicAddress(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  return globalUnicastV6.check(address, 'ipv6') && !nonPublicV6.check(address, 'ipv6');
}

/** The socket's DNS lookup, which refuses names with an address that isn't public, so the address checked is the one connected to. */
const publicOnlyLookup = ((hostname: string, options: unknown, callback: (...args: unknown[]) => void) => {
  dnsLookup(hostname, options as never, (error, address, family) => {
    if (error) return callback(error);
    const list = (Array.isArray(address) ? address : [{ address, family }]) as LookupAddress[];
    if (list.length === 0 || !list.every((entry) => isPublicAddress(entry.address))) return callback(new FetchError('Address is not allowed'));
    return Array.isArray(address) ? callback(null, address) : callback(null, address, family);
  });
}) as typeof dnsLookup;

export interface Download {
  status: number;
  headers: IncomingHttpHeaders;
  body: Buffer;
  /** Where it ended up, after redirects. */
  url: URL;
}

export interface DownloadOptions {
  headers?: Record<string, string>;
  /** The most read of an answer. */
  maxBytes: number;
  /** How long the whole download may take, redirects included. */
  timeout: number;
  /** Whether only the start is kept of what's too big, rather than it failing. */
  partial?: boolean;
}

function get(url: URL, { headers = {}, maxBytes, partial = false }: DownloadOptions, signal: AbortSignal): Promise<Omit<Download, 'url'>> {
  return new Promise((resolve, reject) => {
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const request = send(url, { method: 'GET', lookup: publicOnlyLookup, headers, signal }, (response) => {
      const status = response.statusCode ?? 0;
      // A redirect's own body is never read, so it's not downloaded either
      if (status >= REDIRECTS.from && status <= REDIRECTS.to) {
        request.destroy();
        return resolve({ status, headers: response.headers, body: Buffer.alloc(0) });
      }
      const tooBig = () => request.destroy(new FetchError(`${url.hostname} sent too much`));
      if (!partial && Number(response.headers['content-length']) > maxBytes) return tooBig();
      const chunks: Buffer[] = [];
      let size = 0;
      response.on('data', (chunk: Buffer) => {
        if (size + chunk.length > maxBytes) {
          if (!partial) return tooBig();
          chunks.push(chunk.subarray(0, maxBytes - size));
          request.destroy();
          return resolve({ status, headers: response.headers, body: Buffer.concat(chunks) });
        }
        size += chunk.length;
        chunks.push(chunk);
      });
      response.on('end', () => resolve({ status, headers: response.headers, body: Buffer.concat(chunks) }));
      response.on('error', reject);
    });
    request.on('error', reject);
    request.end();
  });
}

/** Download a link, refusing anything that isn't a public address, also after redirects. Any answer comes back, not only 200. */
export async function downloadPublic(link: string, options: DownloadOptions): Promise<Download> {
  // One deadline for all of it, as a site sending a byte at a time would otherwise keep it going
  const signal = AbortSignal.timeout(options.timeout);
  let url = new URL(link);
  for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new FetchError(`Not a web address: ${url.protocol}`);
    // An address written in the link skips DNS, which the lookup never sees
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (isIP(host) && !isPublicAddress(host)) throw new FetchError('Address is not allowed');
    const answer = await get(url, options, signal).catch((error: unknown) => {
      throw signal.aborted ? new FetchError(`${url.hostname} took too long`) : error;
    });
    const { location } = answer.headers;
    if (answer.status >= REDIRECTS.from && answer.status <= REDIRECTS.to && location) {
      url = new URL(location, url);
      continue;
    }
    return { ...answer, url };
  }
  throw new FetchError(`Too many redirects from ${link}`);
}
