import { prisma } from 'database/index';

import { Prisma, type CustomMessage as CustomMessageRow } from 'generated/prisma/client';

import { asContent, emptyContent, uploadsOf, type MessageContent } from 'utility/messages/content';

/** A custom message with its draft and posted version read. */
export type CustomMessage = Omit<CustomMessageRow, 'draft' | 'published'> & { draft: MessageContent; published: MessageContent | null };

const read = (row: CustomMessageRow): CustomMessage => ({
  ...row,
  draft: asContent(row.draft),
  published: row.published === null ? null : asContent(row.published),
});
const json = (content: MessageContent) => content as unknown as Prisma.InputJsonObject;

/** Whether the draft has changes that aren't posted yet, which is always the case before it's posted the first time. */
export const hasUnpostedChanges = (message: Pick<CustomMessage, 'editedAt' | 'postedAt'>) => !message.postedAt || message.editedAt > message.postedAt;

export async function getCustomMessage(id: string) {
  const row = await prisma.customMessage.findUnique({ where: { id } });
  return row && read(row);
}

export async function getCustomMessageByMessageId(messageId: string) {
  const row = await prisma.customMessage.findUnique({ where: { messageId } });
  return row && read(row);
}

/** A server's messages, in the order they were created. */
export async function getCustomMessages(guildId: string) {
  return (await prisma.customMessage.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } })).map(read);
}

export const countCustomMessages = async (guildId: string) => prisma.customMessage.count({ where: { guildId } });

export async function createCustomMessage(guildId: string, name: string, channelId: string | null, draft = emptyContent()) {
  return read(await prisma.customMessage.create({ data: { guildId, name, channelId, draft: json(draft) } }));
}

export async function updateCustomMessage(id: string, data: Partial<Pick<CustomMessageRow, 'name' | 'channelId' | 'messageId'>>) {
  return read(await prisma.customMessage.update({ where: { id }, data }));
}

/** Save the draft, which marks it as having changes that aren't posted yet. */
export async function saveDraft(id: string, draft: MessageContent) {
  return read(await prisma.customMessage.update({ where: { id }, data: { draft: json(draft), editedAt: new Date() } }));
}

/** Make the draft what members see, posted as the message with that ID, or null for a message that's only shown by buttons. */
export async function publishDraft(id: string, draft: MessageContent, messageId: string | null) {
  const now = new Date();
  return read(await prisma.customMessage.update({ where: { id }, data: { published: json(draft), messageId, postedAt: now, editedAt: now } }));
}

/** Throw away the changes that aren't posted, going back to what members see. */
export async function discardDraft(message: CustomMessage) {
  if (!message.published || !message.postedAt) return message;
  return read(await prisma.customMessage.update({ where: { id: message.id }, data: { draft: json(message.published), editedAt: message.postedAt } }));
}

export const deleteCustomMessage = async (id: string) => prisma.customMessage.delete({ where: { id } });

/** Forget the posts of messages that were deleted, like by hand, so their editors say they aren't posted. */
export const forgetCustomMessagePosts = async (messageIds: string[]) =>
  prisma.customMessage.updateMany({ where: { messageId: { in: messageIds } }, data: { messageId: null } });

/** Keep an uploaded picture. */
export const createMessageFile = async (guildId: string, file: { name: string; contentType: string; data: Uint8Array<ArrayBuffer> }) =>
  prisma.messageFile.create({ data: { guildId, ...file, size: file.data.byteLength }, select: { id: true, name: true, size: true } });

/** Uploaded pictures of a server with their data, to attach them. Only the server's own, so a message can't use another server's. */
export const getMessageFiles = async (guildId: string, ids: string[]) =>
  prisma.messageFile.findMany({ where: { guildId, id: { in: ids } }, select: { id: true, name: true, data: true } });

/** The names and sizes of a server's uploaded pictures, by ID, without their data. */
export async function getMessageFileInfo(guildId: string) {
  const files = await prisma.messageFile.findMany({ where: { guildId }, select: { id: true, name: true, size: true } });
  return new Map(files.map((file) => [file.id, file]));
}

/** Delete the uploaded pictures of a server that neither the draft nor the posted version of any of its messages uses anymore. */
export async function deleteUnusedFiles(guildId: string) {
  const messages = await getCustomMessages(guildId);
  const used = new Set(messages.flatMap((message) => [...uploadsOf(message.draft), ...(message.published ? uploadsOf(message.published) : [])]));
  await prisma.messageFile.deleteMany({ where: { guildId, id: { notIn: [...used] } } });
}
