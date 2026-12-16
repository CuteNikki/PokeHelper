import { askBot } from '@/lib/action';
import { fetchPicture } from '@/lib/bot';

/** An uploaded picture, which only who manages its server sees here. It never changes, so the browser can keep it. */
export async function GET(_: Request, { params }: RouteContext<'/api/pictures/[serverId]/[pictureId]'>) {
  const { serverId, pictureId } = await params;
  const result = await askBot((userId) => fetchPicture(userId, serverId, pictureId));
  if ('error' in result) return new Response(null, { status: 404 });
  return new Response(result.answer.body, {
    headers: { 'Content-Type': result.answer.headers.get('Content-Type') ?? '', 'Cache-Control': 'private, max-age=31536000, immutable' },
  });
}
