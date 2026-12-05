/**
 * Plays the preview scenes in this checkout of the bot and writes what each step showed to a JSON file, which index.ts draws.
 * Runs on its own, as for a before and after it runs in an older checkout too, with that version's code.
 * Usage: `DATABASE_URL=... bun run src/scripts/preview/run.ts <out.json> [scene...]`, started by index.ts.
 */
import { formatEmoji } from 'discord.js';

import type { Frame } from './page';

const [out, ...wanted] = process.argv.slice(2);
if (!out) throw new Error('Usage: run.ts <out.json> [scene...]');
if (!process.env.DATABASE_URL?.includes('127.0.0.1:5433')) throw new Error('The preview only runs on its own database, see database.ts');

// Imported after the checks, as the database connects when it's imported
const [{ prisma }, { loadButtons }, { loadCommands }, { loadSelectMenus }, { loadFonts }, i18n, emojis, mentions, rateLimit, discord, { SCENES }] =
  await Promise.all([
    import('database/index'),
    import('loading/buttons'),
    import('loading/commands'),
    import('loading/selects'),
    import('loading/fonts'),
    import('utility/i18next'),
    import('utility/emojis'),
    import('utility/commandMentions'),
    import('utility/rateLimit'),
    import('./discord'),
    import('./scenes'),
  ]);
const events = {
  command: (await import('../../handlers/events/interaction/command')).default,
  button: (await import('../../handlers/events/interaction/button')).default,
  select: (await import('../../handlers/events/interaction/select')).default,
};

await i18n.initI18Next();
loadFonts();
const { client, guild } = discord.createClient();
await Promise.all([loadCommands(client), loadButtons(client), loadSelectMenus(client)]);

// Made-up IDs for the commands, so mentions of them work like in Discord
const commandIds = new Map([...client.commands.keys()].map((name) => [name, discord.snowflake()]));
discord.registerCommands(client, commandIds);
mentions.setCommandIds(new discord.Collection([...commandIds].map(([name, id]) => [name, { id, name }])));

// The bot's own emojis, drawn here instead of uploaded, with made-up IDs, and their pictures for the page
const known = new Map<string, string>();
const pictures: Record<string, string> = {};
for (const [key, render] of emojis.wantedEmojis()) {
  const picture = await render();
  if (!picture) continue;
  const id = discord.snowflake();
  known.set(key, formatEmoji({ id, name: emojis.emojiName(key, picture) }));
  pictures[id] = `data:image/png;base64,${picture.toString('base64')}`;
}
// Older commits, compared with --before, may not have these yet, and then show the normal emojis and wait out cooldowns
if ('useEmojis' in emojis) emojis.useEmojis(known);

/** Empty every table, so each scene starts from its own data only. */
async function emptyDatabase() {
  const tables = await prisma.$queryRaw<
    { tablename: string }[]
  >`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
  await prisma.guild.create({ data: { guildId: guild.id } });
}

const scenes = wanted.length ? SCENES.filter((scene) => wanted.includes(scene.name)) : SCENES;
const missing = wanted.filter((name) => !SCENES.some((scene) => scene.name === name));
if (missing.length) throw new Error(`Unknown scenes: ${missing.join(', ')}. There are: ${SCENES.map((scene) => scene.name).join(', ')}`);

const frames: Frame[] = [];
for (const scene of scenes) {
  await emptyDatabase();
  await scene.seed?.();
  const chat = new discord.Chat();
  for (const step of scene.steps) {
    chat.beginStep();
    if ('resetCooldowns' in rateLimit) rateLimit.resetCooldowns();
    rateLimit.resetBursts();
    let label: string;
    if ('command' in step) {
      label = step.command;
      const interaction = discord.runCommand(client, guild, chat, step.command, step.options, { locale: step.locale });
      await events.command.options.execute(client, interaction);
    } else {
      const isButton = 'click' in step;
      const found = discord.findComponent(chat, isButton ? step.click : step.select, isButton ? 'button' : 'select');
      const name = found.component.label ?? (isButton ? step.click : step.select);
      label = isButton ? name : `${name}: ${step.values.join(', ')}`;
      const interaction = discord.useComponent(client, guild, chat, found, { values: isButton ? [] : step.values, locale: step.locale });
      await (isButton ? events.button : events.select).options.execute(client, interaction);
    }
    const messages = chat.shown();
    // Only the emoji pictures these messages use, as there are hundreds
    const used = JSON.stringify(messages);
    const names = discord.namesOf(guild, commandIds, Object.fromEntries(Object.entries(pictures).filter(([id]) => used.includes(id))));
    frames.push({ scene: scene.name, label, messages, names });
  }
}

await Bun.write(out, JSON.stringify(frames));
await prisma.$disconnect();
process.exit(0);
