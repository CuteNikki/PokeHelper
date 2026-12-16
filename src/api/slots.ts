import type { Access } from 'api/access';
import { checkRoles } from 'api/checks';
import { buttonRolesOf, checkShownMessages, checkTextLength, mapTexts, withButtonEmojis } from 'api/content';
import type { SlotContent } from 'api/types';
import { customMessagesOf } from 'api/welcome';

import { namesToMentions, usableEmojis } from 'utility/welcome/mentions';

/** A message with slots as it's saved, with everything in it checked against the server and what the message was before. */
export async function checkedSlotContent(access: Access, sent: SlotContent, current: SlotContent, maxLength: number): Promise<SlotContent> {
  const { guild } = access;
  const content = withButtonEmojis(mapTexts(sent, namesToMentions, guild), usableEmojis(guild));
  checkTextLength(content, maxLength);
  checkRoles(access, buttonRolesOf(content), buttonRolesOf(current));
  checkShownMessages(content, current, await customMessagesOf(guild));
  return content;
}
