import { AttachmentBuilder } from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';

/**
 * Data as a JSON file to send, readable by people and programs. One that's too big for Discord is compressed, which makes these about ten
 * times smaller, and null means that wasn't enough.
 */
export function dataFile(
  data: unknown,
  name: string,
  room: number = DiscordLimits.uploadSize,
): { file: AttachmentBuilder; name: string; isCompressed: boolean } | null {
  const json = Buffer.from(JSON.stringify(data, null, 2));
  if (json.length <= room) return { file: new AttachmentBuilder(json, { name }), name, isCompressed: false };
  const compressed = Buffer.from(Bun.gzipSync(json));
  const compressedName = `${name}.gz`;
  return compressed.length <= room ? { file: new AttachmentBuilder(compressed, { name: compressedName }), name: compressedName, isCompressed: true } : null;
}
