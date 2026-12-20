import { ensureGuild } from 'database/guild';
import { prisma } from 'database/index';

/** The About Me the bot has on a server, or null for its own. */
export const getBotLookBio = async (guildId: string) => (await prisma.guildBotLook.findUnique({ where: { guildId }, select: { bio: true } }))?.bio ?? null;

/** Keep the About Me the bot has on a server, as Discord doesn't tell it. */
export async function saveBotLookBio(guildId: string, bio: string | null) {
  await ensureGuild(guildId);
  await prisma.guildBotLook.upsert({ where: { guildId }, update: { bio }, create: { guildId, bio } });
}

/** Forget the bot's look on a server, which Discord also forgets when the bot leaves it. */
export const deleteBotLook = async (guildId: string) => prisma.guildBotLook.deleteMany({ where: { guildId } });
