/**
 * The bot's API for recording the video guides: it answers the dashboard about the made-up server in world.ts instead of a real one,
 * with the previews' Discord without Discord and their throwaway database. Started by index.ts.
 * GUIDE_LANGUAGE is the server's language, GUIDE_API_PORT and API_SECRET where and how the dashboard asks, GUIDE_PICTURES where the
 * pictures Discord would have go, by their path on Discord's CDN.
 */
import { formatEmoji } from 'discord.js';
import { writeFileSync } from 'node:fs';

import type { GuideLanguage } from './world';

/** The made-up ID of the first of the bot's emojis, the others counting up from it. */
const FIRST_EMOJI = 1240000000000500000n;

if (!process.env.DATABASE_URL?.includes('127.0.0.1:5433')) throw new Error("The guides only run on the previews' database, see ../preview/database.ts");
const language = (process.env.GUIDE_LANGUAGE ?? 'en') as GuideLanguage;
// The made-up server speaks the guide's language, which the previews read when they're imported
process.env.PREVIEW_LOCALE = language === 'de' ? 'de' : 'en-US';
const secret = process.env.API_SECRET;
if (!secret) throw new Error('API_SECRET is not set');

// Imported after the checks, as the database connects when it's imported
const [{ handleApiRequest }, { updateBotProfile }, i18n, emojis, { loadFonts }, discord, { guideServer, GUIDE_PICTURES }, art] = await Promise.all([
  import('api/server'),
  import('database/botProfile'),
  import('utility/i18next'),
  import('utility/emojis'),
  import('loading/fonts'),
  import('../preview/discord'),
  import('./world'),
  import('./pictures'),
]);

await i18n.initI18Next();
loadFonts();

// The bot's own emojis, drawn here instead of uploaded, under made-up IDs that stay the same, and the server's icon and banner, written
// to GUIDE_PICTURES for the recording, which shows them where the dashboard asks Discord for them
const known = new Map<string, string>();
const pictures: Record<string, string> = {
  [`icons/${discord.IDS.guild}/${GUIDE_PICTURES.icon}`]: art.drawIcon().toString('base64'),
  [`banners/${discord.IDS.guild}/${GUIDE_PICTURES.banner}`]: art.drawBanner().toString('base64'),
};
for (const [key, render] of emojis.wantedEmojis()) {
  const picture = await render();
  if (!picture) continue;
  const id = String(FIRST_EMOJI + BigInt(known.size));
  known.set(key, formatEmoji({ id, name: emojis.emojiName(key, picture) }));
  pictures[`emojis/${id}`] = picture.toString('base64');
}
emojis.useEmojis(known);
// The everyday look, so the guides don't show the season they were recorded in
await updateBotProfile({ override: 'standard' });
// The server's owner, who records the guides, with a picture of their own, which the member examples show big
const avatar = art.drawAvatar();
const [owner, ...others] = discord.USERS as [(typeof discord.USERS)[number], ...typeof discord.USERS];
pictures[`avatars/${owner.id}/${discord.AVATAR_HASH}`] = avatar.toString('base64');
if (process.env.GUIDE_PICTURES) writeFileSync(process.env.GUIDE_PICTURES, JSON.stringify(pictures));
const users = [{ ...owner, avatar: `data:image/png;base64,${avatar.toString('base64')}` }, ...others];
const { client } = discord.createClient(guideServer(language, users));
// Somewhere for what the dashboard posts, like a custom message, which nobody sees, but is there for the bot to change it later
discord.useChat(new discord.Chat());
// It never logs in, which the API waits for before it answers
Object.assign(client, { isReady: () => true, readyTimestamp: Date.now() });

Bun.serve({ port: Number(process.env.GUIDE_API_PORT ?? 8083), fetch: (request) => handleApiRequest(request, client, secret) });
console.log('ready');
