import { prisma } from 'database/index';

import { Prisma, type Tag as TagRow } from 'generated/prisma/client';

import { recordChange } from 'utility/history';
import { asContent, type MessageContent } from 'utility/messages/content';

/** A tag with what it posts read. */
export type Tag = Omit<TagRow, 'content'> & { content: MessageContent };

const read = (row: TagRow): Tag => ({ ...row, content: asContent(row.content) });
const json = (content: MessageContent) => content as unknown as Prisma.InputJsonObject;

export async function getTag(id: string) {
  const row = await prisma.tag.findUnique({ where: { id } });
  return row && read(row);
}

export async function getTagByName(guildId: string, name: string) {
  const row = await prisma.tag.findUnique({ where: { guildId_name: { guildId, name } } });
  return row && read(row);
}

/** A server's tags, by name. */
export async function getTags(guildId: string) {
  return (await prisma.tag.findMany({ where: { guildId }, orderBy: { name: 'asc' } })).map(read);
}

/** Only the names of a server's tags, by name, for suggestions. */
export async function getTagNames(guildId: string) {
  return (await prisma.tag.findMany({ where: { guildId }, select: { name: true }, orderBy: { name: 'asc' } })).map(({ name }) => name);
}

export const countTags = async (guildId: string) => prisma.tag.count({ where: { guildId } });

/** Make a tag. Throws a unique violation when the server has one with that name. */
export async function createTag(guildId: string, name: string, content: MessageContent) {
  const tag = read(await prisma.tag.create({ data: { guildId, name, content: json(content) } }));
  recordChange({ guildId, area: 'tags', action: 'created', item: name });
  return tag;
}

/** Change a tag. Throws a unique violation when it's renamed to the name of another. */
export async function updateTag(id: string, data: { name?: string; content?: MessageContent }) {
  const { content, ...rest } = data;
  return read(await prisma.tag.update({ where: { id }, data: { ...rest, ...(content ? { content: json(content) } : {}) } }));
}

export async function deleteTag(id: string) {
  const tag = await prisma.tag.delete({ where: { id } });
  recordChange({ guildId: tag.guildId, area: 'tags', action: 'deleted', item: tag.name });
  return tag;
}

/** What the tags of a server post, to keep the pictures uploaded for them. */
export async function getTagContents(guildId: string) {
  return (await prisma.tag.findMany({ where: { guildId }, select: { content: true } })).map(({ content }) => asContent(content));
}
