import type { GuildMember, User } from 'discord.js';

import type { BirthdayMessage, SlotContent } from 'api/types';

import { getGuildBirthdayConfiguration, saveGuildBirthday } from 'database/birthday';

import type { GuildBirthday, Prisma } from 'generated/prisma/client';
import { drawCards, postableIn } from 'utility/cards/message';
import { customEmojiId } from 'utility/emoji';
import type { Translate } from 'utility/i18next';
import { isEmptyContent, withoutSlots } from 'utility/messages/content';
import { asSlotContent, buildSlotMessage, hasButtonEmoji, inBox, textOf, withoutButtonEmoji } from 'utility/messages/slots';
import type { ResponsePayload } from 'utility/response';
import { ThemeColors } from 'utility/theme';
import { fillContent, templatesOf } from 'utility/welcome/content';
import { placeholderValues } from 'utility/welcome/message';
import type { BirthdayValues, PlaceholderValues } from 'utility/welcome/placeholders';

/** The announcement of a birthday, which the dashboard can change all of. */

/** What its buttons have in their custom IDs in place of a custom message's ID. */
export const BIRTHDAY_MESSAGE_ID = 'birthday';
/** The color of boxes while none is set. */
export const BIRTHDAY_COLOR: number = ThemeColors.success;
/** The only text of the default message, which is in the server's language while it's null. */
export const BIRTHDAY_TEXT_ID = 'text';

export const defaultBirthdayContent = (): SlotContent => inBox([textOf(BIRTHDAY_TEXT_ID)]);

/** What the text that wasn't changed says, by its ID. */
export const birthdayDefaultTexts = (t: Translate): Record<string, string> => ({
  [BIRTHDAY_TEXT_ID]: t('birthday.announcement.message', { user: '{user}', age: '{age.text}' }),
});

/** The message as it's stored: the parts of its content, with the line about the age next to them. */
export function birthdayMessageOf({ message }: Pick<GuildBirthday, 'message'>): BirthdayMessage {
  const { ageLine } = (message ?? {}) as { ageLine?: unknown };
  return { content: asSlotContent(message, [], defaultBirthdayContent), ageLine: typeof ageLine === 'string' ? ageLine : null };
}

export const storedBirthdayMessage = ({ content, ageLine }: BirthdayMessage) => ({ ...content, ageLine }) as unknown as Prisma.InputJsonObject;

/** Build the message from what its placeholders say, in the server's language, with its cards drawn. Pinging is left to whoever sends it. */
export async function buildBirthdayContent(content: SlotContent, values: PlaceholderValues, t: Translate, user: User | null): Promise<ResponsePayload> {
  const texts = birthdayDefaultTexts(t);
  const fill = (from: SlotContent) => withoutSlots(fillContent(from, (id) => texts[id] ?? '', values, t).content);
  const filled = fill(content);
  // One that only had placeholders without a value would be empty, which Discord refuses
  const drawn = await drawCards(isEmptyContent(filled) ? fill(defaultBirthdayContent()) : filled, values, t, user);
  return buildSlotMessage(BIRTHDAY_MESSAGE_ID, drawn.content, texts, {}, BIRTHDAY_COLOR, drawn.files);
}

/** The announcement of a member's birthday in a channel. Only they are pinged. */
export async function buildBirthdayMessage(
  member: GuildMember,
  config: Pick<GuildBirthday, 'message'>,
  birthday: Omit<BirthdayValues, 'line'>,
  t: Translate,
  postChannelId: string,
): Promise<ResponsePayload> {
  const { content: saved, ageLine } = birthdayMessageOf(config);
  const content = postableIn(member.guild, postChannelId, saved);
  const texts = birthdayDefaultTexts(t);
  const values = await placeholderValues(member, [...templatesOf(content, (id) => texts[id] ?? ''), ageLine ?? '']);
  const payload = await buildBirthdayContent(content, { ...values, birthday: { ...birthday, line: ageLine } }, t, member.user);
  return { ...payload, allowedMentions: { users: [member.id] } };
}

/** Take a deleted emoji off the buttons of the announcement, which Discord wouldn't take with it anymore. */
export async function handleDeletedBirthdayEmoji(guildId: string, emojiId: string) {
  const isDeleted = (emoji: string) => customEmojiId(emoji) === emojiId;
  const config = await getGuildBirthdayConfiguration(guildId);
  if (!config) return;
  const message = birthdayMessageOf(config);
  if (!hasButtonEmoji(message.content, isDeleted)) return;
  await saveGuildBirthday(
    guildId,
    { message: storedBirthdayMessage({ ...message, content: withoutButtonEmoji(message.content, isDeleted) }) },
    config.updatedAt,
  );
}
