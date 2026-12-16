import { prisma } from 'database/index';

import { RecentCache } from 'utility/cache';

/** Who has a row already, so a command or message doesn't wait for the database each time to make sure. */
const known = new RecentCache<void>(10_000);

/** Make sure someone has a row, which their levels, birthday and the like belong to. Only asks the database the first time. */
export const ensureUser = (userId: string): Promise<void> =>
  known.get(userId, async () => {
    await prisma.user.upsert({ where: { userId }, update: {}, create: { userId } });
  });

/** Whether someone left their name and picture out of the website's leaderboards. */
export const isHiddenOnWebsite = async (userId: string) => (await getHiddenOnWebsite([userId])).has(userId);

/** Who of these left their name and picture out of the website's leaderboards. */
export const getHiddenOnWebsite = async (userIds: string[]): Promise<ReadonlySet<string>> =>
  new Set((await prisma.user.findMany({ where: { userId: { in: userIds }, hiddenOnWebsite: true }, select: { userId: true } })).map(({ userId }) => userId));

export const setHiddenOnWebsite = (userId: string, hiddenOnWebsite: boolean) =>
  prisma.user.upsert({ where: { userId }, update: { hiddenOnWebsite }, create: { userId, hiddenOnWebsite } });

/** Forget that someone has a row, once it's deleted. */
export const forgetUser = (userId: string) => known.forget(userId);
