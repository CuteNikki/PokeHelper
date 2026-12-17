import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';

import { SECOND } from 'utility/duration';

/**
 * Downloads a picture from a link someone typed in, like a card's background. The bot fetching any link would let them reach what only
 * the server can, like http://169.254.169.254, so only http(s) is taken, every address has to be public, it's checked on the address
 * that's really connected to (so DNS can't swap it after the check), each redirect is checked again, and the size and time are limited.
 */

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT = 8 * SECOND;
const MAX_REDIRECTS = 3;
const HTTP_OK = 200;
const REDIRECTS = { from: 300, to: 399 };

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
    if (list.length === 0 || !list.every((entry) => isPublicAddress(entry.address))) return callback(new Error('Address is not allowed'));
    return Array.isArray(address) ? callback(null, address) : callback(null, address, family);
  });
}) as typeof dnsLookup;

interface Answer {
  status: number;
  location?: string;
  type?: string;
  body: Buffer;
}

function get(url: URL): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const request = send(url, { method: 'GET', lookup: publicOnlyLookup, headers: { Accept: 'image/*', 'User-Agent': 'card-renderer/1.0' } }, (response) => {
      const status = response.statusCode ?? 0;
      const { location, 'content-type': type } = response.headers;
      if (status >= REDIRECTS.from && status <= REDIRECTS.to) {
        response.resume();
        return resolve({ status, location, type, body: Buffer.alloc(0) });
      }
      if (Number(response.headers['content-length']) > MAX_BYTES) return request.destroy(new Error('Picture is too big'));
      const chunks: Buffer[] = [];
      let size = 0;
      response.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) return request.destroy(new Error('Picture is too big'));
        chunks.push(chunk);
      });
      response.on('end', () => resolve({ status, location, type, body: Buffer.concat(chunks) }));
      response.on('error', reject);
    });
    request.setTimeout(TIMEOUT, () => request.destroy(new Error('Timed out')));
    request.on('error', reject);
    request.end();
  });
}

/** Download a picture from a link, refusing anything that isn't a public address or a picture. */
export async function fetchPicture(link: string): Promise<Buffer> {
  let url = new URL(link);
  for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Only http(s) links are allowed');
    // An address written in the link skips DNS, which the lookup never sees
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (isIP(host) && !isPublicAddress(host)) throw new Error('Address is not allowed');
    const answer = await get(url);
    if (answer.status >= REDIRECTS.from && answer.status <= REDIRECTS.to && answer.location) {
      url = new URL(answer.location, url);
      continue;
    }
    if (answer.status !== HTTP_OK) throw new Error(`The picture couldn't be loaded (${answer.status})`);
    if (!answer.type?.toLowerCase().startsWith('image/')) throw new Error("It's not a picture");
    return answer.body;
  }
  throw new Error('Too many redirects');
}
