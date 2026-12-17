import { fetchMyData } from '@/lib/bot';
import { requireSession } from '@/lib/session';

/** Everything stored about whoever is logged in, as a file, the same as /privacy gives them. */
export async function GET() {
  const { user } = await requireSession();
  const answer = await fetchMyData(user.id);
  return new Response(answer.body, {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="poke-helper-user-${user.id}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
