import { Prisma } from 'generated/prisma/client';

/** Whether something wasn't saved as there's already one with the same value where there can only be one. */
export const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
