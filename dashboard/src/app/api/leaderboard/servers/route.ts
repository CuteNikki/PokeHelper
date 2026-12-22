import type { ApiErrorAnswer, PublicServersAnswer } from 'bot/api';

import { BotError, fetchPublicServers } from '@/lib/bot';

/** Finds servers with a leaderboard on the website by name, while someone types. For everyone, like the leaderboards themselves. */
export async function GET(request: Request) {
  try {
    return Response.json((await fetchPublicServers(new URL(request.url).searchParams.get('search') ?? '')) satisfies PublicServersAnswer);
  } catch (error) {
    if (!(error instanceof BotError)) throw error;
    return Response.json({ error: error.code } satisfies ApiErrorAnswer, { status: 503 });
  }
}
