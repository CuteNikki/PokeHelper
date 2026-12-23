/** A typed text for `contains`, as Prisma passes these characters on as wildcards, while someone looking for them means the characters. */
export const escapeWildcards = (text: string) => text.replace(/[\\%_]/g, '\\$&');
