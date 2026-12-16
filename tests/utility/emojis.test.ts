import { expect, test } from 'bun:test';

import { botEmojis, emojiName, MAX_EMOJI_NAME, useEmojis, wantedEmojis } from 'utility/emojis';
import { parseEmoji } from 'utility/emoji';

test("every emoji's name fits what Discord takes, fingerprint included", () => {
  const tooLong = [...wantedEmojis().keys()].map((key) => emojiName(key, Buffer.from('picture'))).filter((name) => name.length > MAX_EMOJI_NAME);
  expect(tooLong).toEqual([]);
});

test('only letters, numbers and underscores, as Discord wants', () => {
  for (const key of wantedEmojis().keys()) expect(emojiName(key, Buffer.from('picture'))).toMatch(/^\w+$/);
});

test('a changed picture gets a new name, and the same picture the same one', () => {
  expect(emojiName('txt_trophy', Buffer.from('a'))).toBe(emojiName('txt_trophy', Buffer.from('a')));
  expect(emojiName('txt_trophy', Buffer.from('a'))).not.toBe(emojiName('txt_trophy', Buffer.from('b')));
});

test('every look of the bot emojis can be picked, by the name texts write it with, and buttons keep the uploaded name', () => {
  useEmojis(
    new Map([
      ['txt_gift', '<:txt_gift_1a2b3:100000000000000001>'],
      ['btn_gift', '<:btn_gift_4c5d6:100000000000000002>'],
      ['typ_fire', '<:typ_fire_7e8f9:100000000000000003>'],
      ['sw_on', '<:sw_on_0a1b2:100000000000000004>'],
    ]),
  );
  const names = botEmojis().map((emoji) => emoji.name);
  for (const name of ['bot_gift', 'bot_grey_gift', 'bot_type_fire', 'bot_switch_on']) expect(names).toContain(name);
  // A button's emoji picked in the dashboard is written with the name texts use, and saved as Discord has it
  expect(parseEmoji('<:bot_grey_gift:100000000000000002>', botEmojis(true))).toBe('<:btn_gift_4c5d6:100000000000000002>');
});
