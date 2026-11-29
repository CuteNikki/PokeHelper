import { prisma } from 'database/index';
import { ensureUser } from 'database/user';

import type { Interaction } from 'utility/actions/actions';

/** Count that someone did an action with someone else, like hugging them, and how often that is now, this time included. */
export async function countAction(userId: string, targetId: string, action: Interaction): Promise<number> {
  await ensureUser(userId);
  const { count } = await prisma.actionCount.upsert({
    where: { userId_targetId_action: { userId, targetId, action } },
    create: { userId, targetId, action, count: 1 },
    update: { count: { increment: 1 } },
    select: { count: true },
  });
  return count;
}
