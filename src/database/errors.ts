import { Prisma } from 'generated/prisma/client';

/** Whether something wasn't saved as there's already one with the same value where there can only be one. */
export const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Load something, or make it if it's not there yet, with an upsert. Prisma looks before it makes it when nothing changes on one that's there
 * or when more is loaded with it, so of two at once one can find it made by the other in between. It's asked again then, and finds it.
 */
export async function loadOrMake<T>(upsert: () => Promise<T>): Promise<T> {
  try {
    return await upsert();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return upsert();
  }
}
