import type { ApiErrorAnswer, ApiErrorCode, UploadedPicture } from 'bot/api';

import { askBot } from '@/lib/action';
import { postPicture } from '@/lib/bot';

const refuse = (error: ApiErrorCode, status: number) => Response.json({ error } satisfies ApiErrorAnswer, { status });

/** Discord's limit for a file of a bot, which the bot checks again. */
const MAX_SIZE = 10 * 1024 * 1024;

/**
 * Takes a picture for a custom message, as it is and with its name in the address. Not a server action, as those only take small requests.
 * It's outside of /dashboard, where the proxy would hold back a part of it.
 */
export async function POST(request: Request, { params }: RouteContext<'/api/pictures/[serverId]'>) {
  // Only from the dashboard itself, which browsers say, like Next checks for actions
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return refuse('forbidden', 403);
  const size = Number(request.headers.get('content-length'));
  if (!size || size > MAX_SIZE) return refuse('uploads', 413);

  const { serverId } = await params;
  const name = new URL(request.url).searchParams.get('name') ?? '';
  const result = await askBot(async (userId) => postPicture(userId, serverId, name, await request.arrayBuffer()));
  return 'error' in result ? refuse(result.error, 400) : Response.json(result.answer satisfies UploadedPicture);
}
