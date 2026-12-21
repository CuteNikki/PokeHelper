import { SECOND } from 'utility/duration';
import { downloadPublic } from 'utility/publicFetch';

/** Downloads a picture from a link someone typed in, like a card's background, only from public addresses. */

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT = 8 * SECOND;
const HTTP_OK = 200;

/** Download a picture from a link, refusing anything that isn't a public address or a picture. */
export async function fetchPicture(link: string): Promise<Buffer> {
  const answer = await downloadPublic(link, {
    headers: { Accept: 'image/*', 'User-Agent': 'card-renderer/1.0' },
    maxBytes: MAX_BYTES,
    timeout: TIMEOUT,
  });
  if (answer.status !== HTTP_OK) throw new Error(`The picture couldn't be loaded (${answer.status})`);
  if (!answer.headers['content-type']?.toLowerCase().startsWith('image/')) throw new Error("It's not a picture");
  return answer.body;
}
