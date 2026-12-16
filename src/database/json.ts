import type { SlotContent } from 'api/types';

import type { Prisma } from 'generated/prisma/client';

/** Columns with their message as it's saved, if it's one of them. Plain data, which Prisma's type for JSON can't tell from an interface. */
export const withJson = <D extends { message?: SlotContent }>({ message, ...columns }: D) => ({
  ...columns,
  ...(message && { message: message as unknown as Prisma.InputJsonObject }),
});
