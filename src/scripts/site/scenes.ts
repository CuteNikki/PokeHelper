import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ChannelType } from 'discord.js';

import { prisma } from 'database/index';
import { getXPForLevel } from 'database/leveling';
import { updateRoleMenu } from 'database/roleMenu';

import { runBirthdayJob } from 'utility/birthday/job';
import { defaultRounds } from 'utility/leveling/rounds';
import { withTitle } from 'utility/messages/slots';
import { syncRoleMenuMessage } from 'utility/roleMenu';
import { defaultRoleMenuContent } from 'utility/roleMenuContent';
import { syncTicketPanelMessage } from 'utility/tickets/panel';

import { IDS, type FixtureUser, type ServerOptions } from '../preview/discord';
import type { Scene } from '../preview/scenes';

/** What the website shows of a step: all its messages, or only some, counted from 1. */
export interface SiteView {
  name: string;
  messages?: number[];
}

/**
 * The scenes the website's messages come from: the bot's real messages on a made-up server, in the language of PREVIEW_LOCALE.
 * `views` are what's shown of each step, by its index. Chats that come in message by message have a view of each message.
 */
export interface SiteScene extends Scene {
  views: Record<number, SiteView[]>;
}

const german = (process.env.PREVIEW_LOCALE ?? 'en-US').startsWith('de');
const text = (english: string, deutsch: string) => (german ? deutsch : english);

const picture = (name: string) =>
  `data:image/webp;base64,${readFileSync(join(import.meta.dir, '..', '..', '..', 'dashboard', 'public', 'pictures', `${name}.webp`)).toString('base64')}`;

/** The people on the server. The Professor runs it, Mira is new. Their pictures are the website's. */
const professor: FixtureUser = { id: '1240000000000001001', name: 'Professor', color: '#e67e22', online: true, avatar: picture('professor') };
const mira: FixtureUser = { id: '1240000000000001002', name: 'Mira', online: true, avatar: picture('mira') };
const sam: FixtureUser = { id: '1240000000000001003', name: 'Sam', color: '#3498db', online: true };
const kim: FixtureUser = { id: '1240000000000001004', name: 'Kim' };

export const ROLES = {
  staff: '1240000000000000110',
  scarlet: '1240000000000000111',
  violet: '1240000000000000112',
  shiny: '1240000000000000113',
  raids: '1240000000000000114',
  trading: '1240000000000000115',
};
export const CHANNELS = {
  roles: '1240000000000000210',
  support: '1240000000000000211',
  suggestions: '1240000000000000212',
  tickets: '1240000000000000303',
};

export const SERVER: ServerOptions = {
  name: text('Pallet Town', 'Alabastia'),
  users: [professor, mira, sam, kim],
  roles: [
    { id: ROLES.scarlet, name: text('Scarlet', 'Karmesin'), color: 0xe0525e },
    { id: ROLES.violet, name: text('Violet', 'Purpur'), color: 0x9163d6 },
    { id: ROLES.shiny, name: text('Shiny hunter', 'Shiny-Jäger'), color: 0xd9a400 },
    { id: ROLES.raids, name: 'Raids', color: 0x3f9d6b },
    { id: ROLES.trading, name: text('Trading', 'Tauschen'), color: 0x3f86d9 },
    { id: ROLES.staff, name: 'Staff', color: 0xe67e22 },
  ],
  channels: [
    { id: CHANNELS.roles, name: text('roles', 'rollen'), type: ChannelType.GuildText, parent: IDS.textCategory },
    { id: CHANNELS.support, name: 'support', type: ChannelType.GuildText, parent: IDS.textCategory },
    { id: CHANNELS.suggestions, name: text('suggestions', 'vorschläge'), type: ChannelType.GuildText, parent: IDS.textCategory },
    { id: CHANNELS.tickets, name: 'Tickets', type: ChannelType.GuildCategory },
  ],
  channelNames: {
    [IDS.general]: text('general', 'allgemein'),
    [IDS.counting]: text('counting', 'zählen'),
    [IDS.giveaways]: 'giveaways',
    [IDS.logs]: 'logs',
  },
};

const guild = IDS.guild;

async function seedWelcome() {
  await prisma.welcomeMessage.create({ data: { guildId: guild, kind: 'welcome', channelId: IDS.general } });
  // The Professor is only a little away from the next level, so his next message is a level up
  await prisma.guildLeveling.create({ data: { guildId: guild, enabled: true } });
  await prisma.user.create({ data: { userId: professor.id } });
  await prisma.level.create({ data: { guildId: guild, userId: professor.id, xp: getXPForLevel(27) - 1 } });
}

async function seedCounting() {
  await prisma.guildCounting.create({
    data: {
      guildId: guild,
      channelId: IDS.counting,
      lastNumber: 147,
      lastNumberByUserId: mira.id,
      highestNumber: 412,
      maxLives: 3,
      livesLeft: 3,
      allowMath: true,
    },
  });
}

async function seedTickets() {
  await prisma.ticketPanel.create({
    data: {
      id: 'site-panel',
      guildId: guild,
      channelId: CHANNELS.support,
      name: 'Support',
      types: {
        create: {
          id: 'site-type',
          guildId: guild,
          name: 'Support',
          emoji: '🛟',
          categoryId: CHANNELS.tickets,
          staffRoleIds: [ROLES.staff],
          questions: [text('What do you need help with?', 'Wobei brauchst du Hilfe?')],
        },
      },
    },
  });
}

async function seedRoleMenu() {
  const roles = [
    ['🔴', ROLES.scarlet],
    ['🟣', ROLES.violet],
    ['✨', ROLES.shiny],
    ['⚔️', ROLES.raids],
    ['🔁', ROLES.trading],
  ] as const;
  await prisma.reactionRoleMenu.create({
    data: {
      id: 'site-menu',
      guildId: guild,
      channelId: CHANNELS.roles,
      name: text('Games', 'Spiele'),
      roles: { create: roles.map(([emoji, roleId]) => ({ emoji, roleId })) },
    },
  });
  await updateRoleMenu('site-menu', { message: withTitle(defaultRoleMenuContent('buttons'), text('Pick your roles', 'Hol dir deine Rollen')) });
}

const DAY = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms);

async function seedStarboard() {
  await prisma.guildStarboard.create({ data: { guildId: guild, channelId: IDS.starboard, threshold: 1 } });
}

async function seedSuggestions() {
  await prisma.guildSuggestions.create({ data: { guildId: guild, channelId: CHANNELS.suggestions, threads: false } });
}

async function seedLogs() {
  await prisma.guildLogs.create({ data: { guildId: guild, defaultChannelId: IDS.logs } });
}

async function seedCases() {
  const cases = [
    { type: 'warn', reason: text('Spamming links in #general', 'Links gespammt in #allgemein'), at: 40 * DAY },
    { type: 'timeout', reason: text('Arguing in #general', 'Streit in #allgemein'), at: 29 * DAY, expiresAt: ago(28 * DAY) },
    { type: 'warn', reason: text("Posting someone else's friend code", 'Den Freundescode von jemand anderem gepostet'), at: 20 * DAY },
  ] as const;
  await prisma.guild.update({ where: { guildId: guild }, data: { caseCount: cases.length } });
  await prisma.modCase.createMany({
    data: cases.map((value, index) => ({
      guildId: guild,
      number: index + 1,
      type: value.type,
      userId: sam.id,
      moderatorId: professor.id,
      reason: value.reason,
      expiresAt: 'expiresAt' in value ? value.expiresAt : null,
      createdAt: ago(value.at),
    })),
  });
}

async function seedFriendCodes() {
  await prisma.user.create({ data: { userId: mira.id } });
  await prisma.userFriendCodes.create({ data: { userId: mira.id, nintendoSwitch: '123456789012', pokemonGo: '123456789012', tcgPocket: '1234567890123456' } });
}

async function seedBirthday() {
  await prisma.guildBirthday.create({ data: { guildId: guild, enabled: true, channelId: IDS.general } });
  await prisma.user.create({ data: { userId: mira.id } });
  const today = new Date();
  await prisma.userBirthday.create({
    data: {
      userId: mira.id,
      date: new Date(Date.UTC(2004, today.getUTCMonth(), today.getUTCDate())),
      timezone: 'UTC',
      showAge: true,
      announceInGuildsByDefault: true,
    },
  });
}

async function seedCustomMessage() {
  const content = {
    color: 0x3b4cca,
    blocks: [
      {
        id: 'intro',
        type: 'text',
        text: text(
          '## Welcome to Pallet Town!\nWe trade, battle and raid together. Read the rules, then grab your roles in <#ROLES>.',
          '## Willkommen in Alabastia!\nWir tauschen, kämpfen und raiden zusammen. Lies die Regeln und hol dir dann deine Rollen in <#ROLES>.',
        ).replace('ROLES', CHANNELS.roles),
        accessory: null,
      },
      { id: 'line', type: 'divider', line: true, spacing: 'small' },
      {
        id: 'rules',
        type: 'text',
        text: text(
          '### Rules\n1. Be kind to everyone.\n2. No scams: trade in the game only.\n3. Put spoilers in spoiler tags.',
          '### Regeln\n1. Sei nett zu allen.\n2. Kein Betrug: getauscht wird nur im Spiel.\n3. Spoiler gehören in Spoiler-Tags.',
        ),
        accessory: null,
      },
      {
        id: 'links',
        type: 'buttons',
        buttons: [
          { id: 'raid', label: text('Raid pings', 'Raid-Pings'), emoji: '🔔', color: 'success', action: { type: 'role', roleId: ROLES.raids, mode: 'toggle' } },
          { id: 'site', label: 'Website', emoji: null, color: 'secondary', action: { type: 'link', url: 'https://example.com' } },
        ],
      },
    ],
  };
  await prisma.customMessage.create({ data: { id: 'site-rules', guildId: guild, name: text('Rules', 'Regeln'), channelId: IDS.general, draft: content } });
}

async function seedLeveling() {
  await prisma.guildLeveling.create({ data: { guildId: guild, enabled: true, rounds: { create: defaultRounds(new Date()) } } });
  await prisma.user.createMany({ data: SERVER.users.map((user) => ({ userId: user.id })) });
  const xp = [94_100, 72_300, 41_000, 12_800];
  await prisma.level.createMany({ data: SERVER.users.map((user, index) => ({ guildId: guild, userId: user.id, xp: xp[index]! })) });
}

export const SCENES: SiteScene[] = [
  {
    name: 'general',
    description: 'Mira joins and is welcomed, and the Professor levels up while greeting her',
    seed: seedWelcome,
    steps: [
      { join: mira.id },
      { say: text('Welcome, Mira! Glad to have you here.', 'Willkommen, Mira! Schön, dass du da bist.'), as: professor.id },
      { say: text('Thanks! Does anyone want to trade?', 'Danke! Möchte jemand tauschen?'), as: mira.id },
    ],
    views: {
      0: [{ name: 'welcome' }],
      1: [
        { name: 'chat-professor', messages: [1] },
        { name: 'level-up', messages: [2] },
      ],
      2: [{ name: 'chat-mira' }],
    },
  },
  {
    name: 'counting',
    description: 'Counting up until someone gets it wrong',
    seed: seedCounting,
    steps: [
      { say: '148', as: professor.id, channel: IDS.counting },
      { say: '149', as: mira.id, channel: IDS.counting },
      { say: '15 * 10', as: professor.id, channel: IDS.counting },
      { say: '152', as: mira.id, channel: IDS.counting },
      { command: '/counting info', channel: IDS.counting },
    ],
    views: {
      0: [{ name: 'counting-1' }],
      1: [{ name: 'counting-2' }],
      2: [{ name: 'counting-3' }],
      3: [
        { name: 'counting-4', messages: [1] },
        { name: 'counting-wrong', messages: [2] },
      ],
      4: [{ name: 'counting-info' }],
    },
  },
  {
    name: 'tickets',
    description: 'Mira opens a ticket, and the Professor claims it',
    seed: seedTickets,
    steps: [
      { run: (client) => syncTicketPanelMessage(client.guilds.cache.get(guild)!, 'site-panel', true).then(() => undefined), label: 'The panel is posted' },
      { click: 'ticket:open:', as: mira.id },
      {
        submit: {
          answer0: text(
            'My shiny Eevee trade went through, but it never showed up in my box.',
            'Mein Tausch mit dem Shiny-Evoli hat geklappt, aber es ist nie in meiner Box angekommen.',
          ),
        },
        as: mira.id,
      },
      { click: 'ticket:claim', as: professor.id },
      {
        say: text(
          'Boxes can take a moment to sync. Could you restart the game and check Box 1?',
          'Boxen brauchen manchmal einen Moment. Kannst du das Spiel neu starten und in Box 1 schauen?',
        ),
        as: professor.id,
        channel: 'made',
      },
      { say: text("It's there now! Thank you so much", 'Jetzt ist es da! Vielen Dank'), as: mira.id, channel: 'made' },
    ],
    views: {
      0: [{ name: 'ticket-panel' }],
      2: [{ name: 'ticket', messages: [2] }],
      3: [{ name: 'ticket-claim' }],
      4: [{ name: 'ticket-advice' }],
      5: [{ name: 'ticket-thanks' }],
    },
  },
  {
    name: 'roles',
    description: 'A role menu, and Mira taking a role',
    seed: seedRoleMenu,
    steps: [
      { run: (client) => syncRoleMenuMessage(client.guilds.cache.get(guild)!, 'site-menu', true).then(() => undefined), label: 'The menu is posted' },
      { click: `rr_sel_${ROLES.shiny}`, as: mira.id },
    ],
    views: { 0: [{ name: 'role-menu' }], 1: [{ name: 'role-menu-picked' }] },
  },
  {
    name: 'leveling',
    description: "Mira's rank card",
    seed: seedLeveling,
    steps: [
      { command: '/rank', as: mira.id },
      { command: '/leaderboard', as: mira.id },
    ],
    views: { 0: [{ name: 'rank' }], 1: [{ name: 'leaderboard' }] },
  },
  {
    name: 'giveaway',
    description: 'A giveaway being started',
    steps: [
      { command: '/giveaway start', options: { prize: text('Shiny Charizard', 'Shiny-Glurak'), duration: '2d', winners: 2, channel: IDS.giveaways } },
      { click: 'gwdraft:start' },
    ],
    views: { 1: [{ name: 'giveaway', messages: [1] }] },
  },
  {
    name: 'starboard',
    description: 'A message reaching the starboard',
    seed: seedStarboard,
    steps: [
      { say: text('I finally caught a shiny Rayquaza!', 'Ich hab endlich ein Shiny-Rayquaza gefangen!'), as: mira.id },
      { react: '⭐', on: 'Rayquaza', as: sam.id },
    ],
    views: { 1: [{ name: 'starboard', messages: [2] }] },
  },
  {
    name: 'suggestions',
    description: 'A suggestion being made',
    seed: seedSuggestions,
    steps: [
      { command: '/suggest', as: mira.id },
      {
        submit: { text: text('A channel for raid hours, so we can find each other faster.', 'Ein Kanal für Raid-Stunden, damit wir uns schneller finden.') },
        as: mira.id,
      },
    ],
    views: { 1: [{ name: 'suggestion', messages: [2] }] },
  },
  {
    name: 'moderation',
    description: "A member's cases",
    seed: seedCases,
    steps: [{ command: '/cases', options: { user: sam.id } }],
    views: { 0: [{ name: 'cases' }] },
  },
  {
    name: 'logs',
    description: 'An edited message in the logs',
    seed: seedLogs,
    steps: [
      { say: text('Does anyone want to trade a shiny Eevee?', 'Möchte jemand ein Shiny-Evoli tauschen?'), as: sam.id },
      { edit: text('Eevee', 'Evoli'), to: text('Does anyone want to trade a shiny Vulpix?', 'Möchte jemand ein Shiny-Vulpix tauschen?') },
    ],
    views: { 1: [{ name: 'log-edit', messages: [2] }] },
  },
  {
    name: 'pokedex',
    description: 'A Pokémon in the Pokédex',
    steps: [{ command: '/pokedex', options: { pokemon: 'lucario' } }],
    views: { 0: [{ name: 'pokedex' }] },
  },
  {
    name: 'guess',
    description: 'A guessing game',
    steps: [{ command: '/guess' }],
    views: { 0: [{ name: 'guess' }] },
  },
  {
    name: 'friend-codes',
    description: "Mira's friend codes",
    seed: seedFriendCodes,
    steps: [{ command: '/friendcode view', as: mira.id }],
    views: { 0: [{ name: 'friend-codes' }] },
  },
  {
    name: 'birthday',
    description: "Mira's birthday being announced",
    seed: seedBirthday,
    steps: [
      {
        // The preview never connects, so it has no shard, which the job checks to know its servers are its own
        run: (client) => {
          client.ws.shards.set(0, {} as never);
          return runBirthdayJob(client);
        },
        label: 'The birthday job',
      },
    ],
    views: { 0: [{ name: 'birthday' }] },
  },
  {
    name: 'custom-message',
    description: 'A custom message being posted',
    seed: seedCustomMessage,
    steps: [{ command: '/message-config edit', options: { message: 'site-rules' } }, { click: 'cmsgcfg:post:' }],
    views: { 1: [{ name: 'custom-message', messages: [1] }] },
  },
  {
    name: 'away',
    description: 'Someone mentioning a member who is away',
    steps: [
      { command: '/afk', options: { reason: text('Catching shinies, back tonight', 'Shinys fangen, heute Abend zurück') }, as: mira.id },
      { say: text('<@MIRA> want to raid?', '<@MIRA> Lust auf einen Raid?').replace('MIRA', mira.id), as: sam.id },
    ],
    views: { 1: [{ name: 'away' }] },
  },
  {
    name: 'bot-look',
    description: "The bot look settings, with a nickname of the server's own",
    steps: [
      { command: '/bot-look-config settings' },
      { click: 'settings:bot-look:_:nickname:-:-' },
      { submit: { value: text('Lab Assistant', 'Laborassistent') } },
    ],
    views: { 2: [{ name: 'bot-look' }] },
  },
  {
    name: 'help',
    description: 'The help menu',
    steps: [{ command: '/help' }],
    views: { 0: [{ name: 'help' }] },
  },
];
