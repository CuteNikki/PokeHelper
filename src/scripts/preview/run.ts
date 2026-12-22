/**
 * Plays the preview scenes in this checkout of the bot and writes what each step showed to a JSON file, which index.ts draws.
 * Runs on its own, as for a before and after it runs in an older checkout too, with that version's code.
 * Usage: `DATABASE_URL=... bun run src/scripts/preview/run.ts <out.json> [scene...]`, started by index.ts.
 * PREVIEW_SCENES is the module with other scenes and the server they play on, and PREVIEW_LOCALE the language, like for the
 * messages on the website.
 */
import { Events, formatEmoji } from 'discord.js';

import type { ServerOptions } from './discord';
import type { Frame } from './page';
import type { Profile } from './popout';
import type { Scene } from './scenes';

const [out, ...wanted] = process.argv.slice(2);
if (!out) throw new Error('Usage: run.ts <out.json> [scene...]');
if (!process.env.DATABASE_URL?.includes('127.0.0.1:5433')) throw new Error('The preview only runs on its own database, see database.ts');

// Imported after the checks, as the database connects when it's imported
const [{ prisma }, { loadButtons }, { loadCommands }, { loadSelectMenus }, { loadFonts }, i18n, emojis, mentions, rateLimit, discord, module] =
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
    import(process.env.PREVIEW_SCENES ?? './scenes') as Promise<{ SCENES: Scene[]; SERVER?: ServerOptions }>,
  ]);
const { SCENES, SERVER } = module;
const { loadEventHandlers, dispatch } = await import('./events');
const { forgetLogConfig } = await import('utility/logs/send');
const { forgetUser } = await import('database/user');
const { forgetCountingChannels } = await import('database/counting');
const { forgetAfk } = await import('utility/afk');
const events = {
  command: (await import('../../handlers/events/interaction/command')).default,
  button: (await import('../../handlers/events/interaction/button')).default,
  select: (await import('../../handlers/events/interaction/select')).default,
  autocomplete: (await import('../../handlers/events/interaction/autocomplete')).default,
  modal: (await import('../../handlers/events/interaction/modal')).default,
};
const pokedexNames = await import('utility/pokedex/names');

let names: Promise<unknown> | undefined;
/**
 * The real names of Pokémon, types and so on, as a scene is over long before they're there, and would show ones made from slugs, which
 * are English in every language. Only for scenes that need them, as they take a few seconds.
 */
const waitForNames = () =>
  // Older commits, compared with --before, may not have it yet
  (names ??= ('loadCompleteNames' in pokedexNames ? pokedexNames.loadCompleteNames() : Promise.resolve()).catch((error: unknown) =>
    console.warn("The Pokémon names couldn't be loaded, so they're made from slugs, in English:", error),
  ));

await i18n.initI18Next();
loadFonts();

// The made-up members' pictures, which the bot loads from Discord to draw them, like on rank cards, and the files they send
const realFetch = globalThis.fetch;
globalThis.fetch = Object.assign((...[input, init]: Parameters<typeof fetch>) => {
  const picture = typeof input === 'string' && (discord.pictureOf(input) ?? discord.fileOf(input));
  return realFetch(picture || input, init);
}, realFetch);

const { client, guild } = discord.createClient(SERVER);
await Promise.all([loadCommands(client), loadButtons(client), loadSelectMenus(client)]);
const handlers = await loadEventHandlers();
const nameOf = (userId: string) => discord.USERS.find((user) => user.id === userId)?.name ?? 'Someone';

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
  // What the bot keeps in memory about the rows that were just emptied, which the next scene would otherwise still see
  forgetLogConfig(guild.id);
  forgetCountingChannels();
  for (const user of discord.USERS) {
    forgetUser(user.id);
    forgetAfk(user.id);
  }
}

const scenes = wanted.length ? SCENES.filter((scene) => wanted.includes(scene.name)) : SCENES;
const missing = wanted.filter((name) => !SCENES.some((scene) => scene.name === name));
if (missing.length) throw new Error(`Unknown scenes: ${missing.join(', ')}. There are: ${SCENES.map((scene) => scene.name).join(', ')}`);

/** `made` is the channel the scene made last, like a ticket's, and `dm` the member's direct messages, whose IDs are only made up while it plays. */
const channelFor = (channel: string | undefined, userId: string) =>
  channel === 'made' ? discord.newestChannel() : channel === 'dm' ? discord.dmWith(client, userId) : channel;

const frames: Frame[] = [];
for (const scene of scenes) {
  await emptyDatabase();
  await scene.seed?.();
  const chat = new discord.Chat();
  discord.useChat(chat);
  discord.resetMembers(guild);
  discord.resetChannels(guild);
  discord.resetServers(client);
  discord.addServers(client, scene.servers ?? []);
  discord.addChannels(guild, scene.channels ?? []);
  for (const step of scene.steps) {
    // Read before the step begins, which closes it
    const form = chat.openForm();
    chat.beginStep();
    if ('resetCooldowns' in rateLimit) rateLimit.resetCooldowns();
    rateLimit.resetBursts();
    const as = 'as' in step && step.as ? step.as : discord.USERS[0]!.id;
    let label: string;
    let input: Frame['input'];
    let profile: Profile | undefined;
    if ('command' in step) {
      label = step.command;
      // A message's link by some of its text, as its ID is only made up while the scene plays
      const options =
        step.options &&
        Object.fromEntries(
          Object.entries(step.options).map(([name, value]) => [
            name,
            typeof value === 'string' ? value.replace(/\{\{link:(.+?)\}\}/g, (_, text: string) => chat.linkTo(text)) : value,
          ]),
        );
      if (client.commands.get(step.command.slice(1).split(' ')[0] ?? '')?.category === 'pokemon') await waitForNames();
      const interaction = discord.runCommand(client, guild, chat, step.command, options, {
        userId: as,
        locale: step.locale,
        channelId: channelFor(step.channel, as),
      });
      await events.command.options.execute(client, interaction);
    } else if ('submit' in step) {
      if (!form?.modal) throw new Error(`${scene.name}: there's no form open to send`);
      label = `${form.modal.title} sent`;
      await events.modal.options.execute(client, discord.submitForm(client, guild, chat, form, step.submit, { userId: as, locale: step.locale }));
    } else if ('click' in step || 'select' in step) {
      const isButton = 'click' in step;
      const found = discord.findComponent(chat, isButton ? step.click : step.select, isButton ? 'button' : 'select');
      const name = found.component.label ?? (isButton ? step.click : step.select);
      label = isButton ? name : `${name}: ${step.values.join(', ')}`;
      const interaction = discord.useComponent(client, guild, chat, found, { userId: as, values: isButton ? [] : step.values, locale: step.locale });
      await (isButton ? events.button : events.select).options.execute(client, interaction);
    } else if ('app' in step) {
      label = `Apps > ${step.app}`;
      await events.command.options.execute(client, discord.runMessageCommand(client, guild, chat, step.app, step.on, { locale: step.locale }));
    } else if ('post' in step) {
      label = 'Another bot posts';
      discord.otherBotPosts(chat, step.post);
    } else if ('say' in step) {
      label = `${nameOf(as)}: ${step.say}`;
      await dispatch(client, handlers, chat, Events.MessageCreate, discord.memberSays(guild, chat, step.say, as, channelFor(step.channel, as), step));
    } else if ('react' in step) {
      label = `${nameOf(as)} reacts ${step.react}`;
      await dispatch(client, handlers, chat, Events.MessageReactionAdd, ...discord.memberReacts(client, guild, chat, step.react, step.on, as), {
        type: 0,
        burst: false,
      });
    } else if ('edit' in step) {
      label = 'Message edited';
      await dispatch(client, handlers, chat, Events.MessageUpdate, ...discord.memberEdits(guild, chat, step.edit, step.to, channelFor(step.channel, as)));
    } else if ('delete' in step) {
      label = 'Message deleted';
      await dispatch(client, handlers, chat, Events.MessageDelete, discord.memberDeletes(guild, chat, step.delete, channelFor(step.channel, as)));
    } else if ('type' in step) {
      label = `${nameOf(as)} types ${step.type}`;
      const channelId = step.channel ?? discord.IDS.general;
      if (step.option) {
        await waitForNames();
        const value = step.value ?? '';
        const suggestions = discord.autocomplete(client, step.type, step.option, value, { userId: as });
        await events.autocomplete.options.execute(client, suggestions.interaction);
        const { description, more, choices } = suggestions;
        input = { text: step.type, channelId, option: { name: step.option, value, description, more, choices } };
      } else {
        const commands = step.type.startsWith('/') ? discord.commandList(client, step.type.slice(1)) : undefined;
        input = { text: step.type, channelId, commands };
      }
    } else if ('open' in step) {
      const found = discord.findComponent(chat, step.open, 'select');
      label = `${(found.component as { placeholder?: string }).placeholder ?? step.open} opened`;
      chat.openSelect(found.messageId, found.component.custom_id!, as);
    } else if ('profile' in step) {
      if (!scene.sidebar) throw new Error(`${scene.name}: a profile opens from the member list, which needs sidebar: true`);
      label = `${nameOf(as)} opens a profile`;
      profile = await discord.profileOf(guild, step.profile, as);
    } else if ('hover' in step) {
      label = `${nameOf(as)} points at a message`;
      chat.hover(step.hover, as);
    } else if ('run' in step) {
      label = step.label;
      await step.run(client);
    } else if ('join' in step) {
      label = `${nameOf(step.join)} joins`;
      await dispatch(client, handlers, chat, Events.GuildMemberAdd, discord.memberJoins(guild, step.join));
    } else {
      label = `${nameOf(step.leave)} leaves`;
      await dispatch(client, handlers, chat, Events.GuildMemberRemove, discord.memberLeaves(guild, step.leave));
    }
    let messages = chat.shown(scene.dmsOf && discord.dmWith(client, scene.dmsOf));
    let sidebar: Frame['sidebar'];
    if (scene.sidebar) {
      // Like Discord, one channel at a time: where the bot's newest message went, else where the member is
      const channelOf = (value: (typeof messages)[number]) => value.channelId ?? discord.IDS.general;
      const stepChannel = 'channel' in step && step.channel ? step.channel : discord.IDS.general;
      const newest = messages.findLast((value) => value.authorId === discord.IDS.bot);
      const channelId = input || !newest ? stepChannel : channelOf(newest);
      // Channels with new messages in them, not only edited ones, which Discord shows as unread
      const unread = [...new Set(messages.filter((value) => !value.edited).map(channelOf))].filter((id) => id !== channelId);
      messages = messages.filter((value) => channelOf(value) === channelId);
      sidebar = { list: discord.sidebarOf(guild, as), channelId, unread, profile };
    }
    // Only the emoji pictures these messages use, as there are hundreds
    const used = JSON.stringify(messages);
    const names = discord.namesOf(guild, commandIds, Object.fromEntries(Object.entries(pictures).filter(([id]) => used.includes(id))));
    frames.push({ scene: scene.name, label, messages, names, input, sidebar });
  }
}

await Bun.write(out, JSON.stringify(frames));
await prisma.$disconnect();
process.exit(0);
