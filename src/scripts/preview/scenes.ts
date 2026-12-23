import { createCanvas } from '@napi-rs/canvas';
import { ButtonStyle, ChannelType, ComponentType } from 'discord.js';

import type { ExtendedClient } from 'classes/base/client';
import { getLatestUserEntry } from 'database/blacklist';
import { createFeedback } from 'database/feedback';
import { getGiveaway } from 'database/giveaways';
import { prisma } from 'database/index';
import type { Prisma } from 'generated/prisma/client';

import { addToBlacklist, loadBlacklist } from 'utility/blacklist';
import { buildAppealDm } from 'utility/blacklistMessages';
import { DiscordLimits } from 'utility/discordLimits';
import { buildFeedbackAnswer, buildFeedbackReply, buildFeedbackSent, buildNewFeedback } from 'utility/feedback/messages';
import { endGiveaway } from 'utility/giveaways/end';
import { getTranslate, guildTranslate } from 'utility/i18next';
import { defaultRounds, startOf } from 'utility/leveling/rounds';
import type { ResponsePayload } from 'utility/response';
import type { RoleJob } from 'utility/roleTools/job';
import { startId } from 'utility/roleTools/targets';
import { renderJob } from 'utility/roleTools/view';
import { syncTicketPanelMessage } from 'utility/tickets/panel';
import { buildAlertMessage } from 'utility/socialAlerts/message';
import { type FeedItem, fetchItems } from 'utility/socialAlerts/sources';

import type { Block, Box, MessageContent } from 'utility/messages/content';

import type { MessageBody } from './components';
import { type FixtureChannel, type FixtureServer, IDS, USERS, snowflake } from './discord';

/**
 * The previews: made-up data in the preview database, then the steps a member takes, like using a command and pressing a button
 * on its reply. Each step is a picture. Add one for a message that's being worked on, with data that shows all of its parts.
 */

/**
 * What a member does in a step: use a command, press a button or pick in a select on the bot's messages, or something the bot
 * hears about from Discord's events, like writing a message (in the general channel unless another is given), reacting to,
 * editing or deleting the newest message with some text, or joining or leaving. As the first member unless `as` says who.
 * `hover` only points at the newest message with some text, to show the toolbar Discord shows over it then, and `open`
 * opens a select (by placeholder or custom ID) to show its choices. `type` shows text in the chat input, and after a slash
 * the command picker with the commands that match. With `option`, a command's option with suggestions is being filled in,
 * with `value` typed so far, which shows what the bot suggests for it. `submit` sends the form the step before opened, with
 * what's typed into its fields by custom ID. In a command's options, `{{link:text}}` is the link of the newest message with
 * that text, for options asking for one. The channel `made` is the one the scene made last, like a ticket or thread, and `dm` the member's
 * direct messages with the bot. A `say` with `answers` replies to the newest message with that text there, and
 * one with `files` has files, as data URLs by their names.
 */
export type Step =
  | { command: string; options?: Record<string, string | number | boolean>; as?: string; channel?: string; locale?: string }
  | { click: string; as?: string; locale?: string }
  | { submit: Record<string, string>; as?: string; locale?: string }
  | { select: string; values: string[]; as?: string; locale?: string }
  | { say: string; as?: string; channel?: string; answers?: string; files?: Record<string, string> }
  /** Another bot posts a message, as Discord's API takes it. */
  | { post: MessageBody }
  /** A command from the Apps menu of the newest message with some text. */
  | { app: string; on: string; locale?: string }
  | { react: string; on: string; as?: string }
  | { edit: string; to: string; as?: string; channel?: string }
  | { delete: string; as?: string; channel?: string }
  | { hover: string; as?: string }
  | { open: string; as?: string }
  /** Clicks a member in the member list, by ID, which pops out their profile, in scenes with the sidebar. Not their own. */
  | { profile: string; as?: string }
  | { type: string; option?: string; value?: string; as?: string; channel?: string }
  /** Anything the bot does by itself, like a job that runs every minute. */
  | { run: (client: ExtendedClient) => Promise<void>; label: string }
  | { join: string }
  | { leave: string };

export interface Scene {
  name: string;
  description: string;
  seed?: () => Promise<void>;
  /** Draw the server's channel list beside the chat, as the member taking each step sees it. */
  sidebar?: boolean;
  /** Show all of a member's direct messages with the bot after each step, by their ID, instead of what the step changed anywhere. */
  dmsOf?: string;
  /** Other servers everyone is on too. */
  servers?: FixtureServer[];
  /** Channels only this scene has, like a private one for the staff. */
  channels?: FixtureChannel[];
  steps: Step[];
}

const [alex, sam, robin, kim, jo] = USERS.map((user) => user.id) as [string, string, string, string, string];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(Date.now() - ms);
const from = (ms: number) => new Date(Date.now() + ms);

/** What social alerts follow in the examples, each with the newest of what it shows, read from the real platforms. */
const ALERT_EXAMPLES = [
  { id: 'alert-youtube', platform: 'youtube', source: 'UCSJ4gkVC6NrvII8umztf0Ow', label: 'Lofi Girl', roleId: IDS.trainerRole },
  { id: 'alert-twitch', platform: 'twitch', source: '45044816', label: 'MontanaBlack88', roleId: null },
  { id: 'alert-bluesky', platform: 'bluesky', source: 'did:plc:z72i7hdynmk6r22z27h6tvur', label: '@bsky.app', roleId: null },
  { id: 'alert-rss', platform: 'rss', source: 'https://blog.rust-lang.org/feed.xml', label: 'Rust Blog', roleId: null },
  { id: 'alert-music', platform: 'music', source: '159260351', label: 'Taylor Swift', roleId: null },
  { id: 'alert-podcast', platform: 'podcast', source: 'https://feeds.simplecast.com/54nAGcIl', label: 'The Daily', roleId: null },
] as const;

async function seedSocialAlerts() {
  await prisma.socialAlert.createMany({ data: ALERT_EXAMPLES.map((alert) => ({ ...alert, guildId: IDS.guild, channelId: IDS.general })) });
}

/** A YouTube stream that's on, with what YouTube says about it, as the feed only has the newest videos. */
async function youtubeStream(): Promise<FeedItem> {
  const page = await (await fetch('https://www.youtube.com/@LofiGirl/live', { headers: { Cookie: 'SOCS=CAI' } })).text();
  const videoId = /"videoId":"([\w-]{11})"/.exec(page)![1]!;
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const about = (await (await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`)).json()) as {
    title: string;
    author_name: string;
  };
  return {
    id: videoId,
    kind: 'stream',
    title: about.title,
    url,
    author: about.author_name,
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    game: null,
  };
}

const MODMAIL = '1240000000000000220';
const MODMAIL_LOGS = '1240000000000000221';
/** The staff's channels for modmail, which members can't see. */
const MODMAIL_CHANNELS: FixtureChannel[] = [
  { id: MODMAIL, name: 'modmail', type: ChannelType.GuildText, parent: IDS.staffCategory, isPrivate: true },
  { id: MODMAIL_LOGS, name: 'modmail-logs', type: ChannelType.GuildText, parent: IDS.staffCategory, isPrivate: true },
];

const TICKETS = '1240000000000000320';
const CLOSED_TICKETS = '1240000000000000321';
/** Where tickets open and where closed ones go. */
const TICKET_CHANNELS: FixtureChannel[] = [
  { id: TICKETS, name: 'Tickets', type: ChannelType.GuildCategory },
  { id: CLOSED_TICKETS, name: 'Closed tickets', type: ChannelType.GuildCategory },
];
/** As many channels as fit in a category. */
const filled = (parent: string): FixtureChannel[] =>
  Array.from({ length: DiscordLimits.channelsPerCategory }, (_, index) => ({
    id: String(BigInt(parent) + 1000n + BigInt(index)),
    name: `support-${index}`,
    type: ChannelType.GuildText,
    parent,
  }));

const seedTickets = async () => {
  const places = { categoryId: TICKETS, closedCategoryId: CLOSED_TICKETS };
  const type = { id: 'preview-type', guildId: IDS.guild, name: 'Support', emoji: '🛟', dmTranscript: false, ...places };
  await prisma.ticketPanel.create({
    data: { id: 'preview-panel', guildId: IDS.guild, channelId: IDS.general, name: 'Support', types: { create: type } },
  });
};
const postTicketPanel: Step = {
  label: 'Panel posted',
  run: async (client) => {
    await syncTicketPanelMessage(client.guilds.cache.get(IDS.guild)!, 'preview-panel');
  },
};

const seedModmail = async () => {
  await prisma.guildModmail.create({
    data: { guildId: IDS.guild, channelId: MODMAIL, logChannelId: MODMAIL_LOGS, pingRoleIds: [IDS.trainerRole], rating: true },
  });
};

/** Other servers whose staff can be written to. */
const otherServer = (id: string, name: string): FixtureServer => ({
  id,
  name,
  channels: [{ id: String(BigInt(id) + 100n), name: 'modmail', type: ChannelType.GuildText, isPrivate: true }],
});
const MODMAIL_SERVERS = [otherServer('1240000000000100000', 'Pallet Town'), otherServer('1240000000000200000', 'Shiny Hunters')];

/** More than fit in one select. */
const MANY_MODMAIL_SERVERS = Array.from({ length: 28 }, (_, index) =>
  otherServer(String(1240000000001000000n + BigInt(index) * 100000n), `Route ${index + 101}`),
);

const seedModmailServers = async (servers: FixtureServer[]) => {
  await seedModmail();
  for (const { id, channels } of servers) {
    await prisma.guild.create({ data: { guildId: id } });
    await prisma.guildModmail.create({ data: { guildId: id, channelId: channels[0]!.id } });
  }
};

/** Post an alert's message about something new, like the job does. */
async function postAlert(client: ExtendedClient, alertId: string, item: FeedItem | undefined) {
  const guild = client.guilds.cache.get(IDS.guild)!;
  const alert = await prisma.socialAlert.findUniqueOrThrow({ where: { id: alertId } });
  if (!item) throw new Error(`Nothing to show for ${alertId}`);
  const channel = guild.channels.cache.get(IDS.general);
  if (channel?.isSendable()) await channel.send(await buildAlertMessage(guild, alert, item, guildTranslate(guild)));
}

const newestOf = async (platform: (typeof ALERT_EXAMPLES)[number]['platform'], source: string, kind: FeedItem['kind']) =>
  (await fetchItems(platform, source, () => false)).find((item) => item.kind === kind);

/** Suggestions with every status and some votes, more than fit on one page. */
async function seedSuggestions() {
  await prisma.guildSuggestions.create({ data: { guildId: IDS.guild, channelId: IDS.general } });
  const suggestions = [
    {
      text: 'A channel for trading shiny Pokémon, so trades stop getting lost in general.',
      authorId: alex,
      status: 'approved',
      reason: 'Coming this weekend!',
      up: [sam, robin, kim, jo],
      down: [],
    },
    { text: 'Weekly raid nights on Fridays.', authorId: sam, status: 'planned', up: [alex, kim], down: [jo] },
    { text: 'Let us pick a role color when we reach level 10.', authorId: robin, anonymous: true, status: 'pending', up: [alex], down: [sam] },
    { text: 'A bot command that shows type matchups.', authorId: kim, status: 'implemented', reason: 'Try /pokedex!', up: [alex, sam, robin], down: [] },
    { text: 'Delete the general channel.', authorId: jo, status: 'denied', reason: "We'd rather keep it.", up: [], down: [alex, sam, robin, kim] },
    { text: 'Movie nights in the voice channel.', authorId: alex, status: 'pending', up: [robin], down: [] },
    { text: 'Ping everyone for every message.', authorId: jo, status: 'denied', up: [], down: [alex, kim] },
  ] as const;
  for (const [index, suggestion] of suggestions.entries()) {
    const decided = suggestion.status !== 'pending';
    await prisma.suggestion.create({
      data: {
        guildId: IDS.guild,
        number: index + 1,
        authorId: suggestion.authorId,
        anonymous: 'anonymous' in suggestion,
        text: suggestion.text,
        channelId: IDS.general,
        messageId: snowflake(),
        status: suggestion.status,
        reason: 'reason' in suggestion ? suggestion.reason : null,
        statusById: decided ? alex : null,
        statusAt: decided ? ago((suggestions.length - index) * HOUR) : null,
        createdAt: ago((suggestions.length - index) * DAY),
        votes: { create: [...suggestion.up.map((userId) => ({ userId, up: true })), ...suggestion.down.map((userId) => ({ userId, up: false }))] },
      },
    });
  }
}

/** How a role job looks while it runs in a big server, as the made-up one is done right away. */
async function postRunningRoleJob(client: ExtendedClient) {
  const channel = client.channels.cache.get(IDS.general);
  const job: RoleJob = {
    id: 'preview',
    guildId: IDS.guild,
    change: { action: 'give', roleId: IDS.trainerRole, target: 'humans', withRoleId: IDS.botsRole },
    userId: USERS[0]!.id,
    total: 2_480,
    handled: 1_024,
    changed: 1_021,
    failed: 2,
    status: 'running',
    stopReason: null,
    watchers: 0,
    isSettled: false,
    finished: Promise.resolve(),
  };
  if (channel?.isSendable()) await channel.send(renderJob(job, guildTranslate(client.guilds.cache.get(IDS.guild)), true));
}

/** Running and ended giveaways with entries, more than fit on one page. */
async function seedGiveaways() {
  const giveaways = [
    { prize: 'Discord Nitro', status: 'active', winnerCount: 2, endsAt: from(DAY), entries: [alex, sam, robin] },
    { prize: 'Shiny Charizard', status: 'active', winnerCount: 1, endsAt: from(3 * HOUR), entries: [sam, kim] },
    { prize: 'Steam gift card', status: 'active', winnerCount: 3, endsAt: from(6 * DAY), entries: [] },
    { prize: 'Mewtwo raid pass', status: 'ended', winnerCount: 1, endedAt: ago(2 * DAY), entries: [alex, robin, jo], winners: [robin] },
    { prize: 'Nitro Basic', status: 'ended', winnerCount: 1, endedAt: ago(25 * DAY), entries: [kim], winners: [kim] },
    { prize: 'Pikachu plush', status: 'cancelled', winnerCount: 1, endedAt: ago(30 * DAY), entries: [sam] },
  ] as const;
  await prisma.guild.update({ where: { guildId: IDS.guild }, data: { giveawayCount: giveaways.length } });
  for (const [index, giveaway] of giveaways.entries()) {
    await prisma.giveaway.create({
      data: {
        guildId: IDS.guild,
        number: index + 1,
        status: giveaway.status,
        channelId: IDS.giveaways,
        messageId: snowflake(),
        hostId: alex,
        locale: 'en-US',
        prize: giveaway.prize,
        winnerCount: giveaway.winnerCount,
        durationMinutes: 24 * 60,
        endsAt: 'endsAt' in giveaway ? giveaway.endsAt : ago(3 * DAY),
        endedAt: 'endedAt' in giveaway ? giveaway.endedAt : null,
        entries: { create: giveaway.entries.map((userId) => ({ userId })) },
        winners: 'winners' in giveaway ? { create: giveaway.winners.map((userId) => ({ userId })) } : undefined,
      },
    });
  }
}

/** A counting game that's been going for a while, with an ended run before it, milestones and stats for everyone. */
async function seedCounting() {
  const started = ago(232 * DAY);
  await prisma.guildCounting.create({
    data: {
      guildId: IDS.guild,
      channelId: IDS.counting,
      lastNumber: 6071,
      lastNumberAt: ago(2 * HOUR),
      lastNumberByUserId: sam,
      lastNumberMessageId: snowflake(),
      highestNumber: 6071,
      highestNumberAt: ago(2 * HOUR),
      highestNumberByUserId: sam,
      highestNumberMessageId: snowflake(),
    },
  });
  await prisma.countingRun.create({
    data: { guildId: IDS.guild, startedAt: ago(300 * DAY), endedAt: ago(233 * DAY), endedByUserId: robin, finalNumber: 412 },
  });
  const milestones = [100, 250, 500, 1000, 2500, 5000];
  await prisma.countingRun.create({
    data: {
      guildId: IDS.guild,
      startedAt: started,
      entries: {
        create: milestones.map((number, index) => ({
          guildId: IDS.guild,
          number,
          userId: [alex, sam, robin, alex, kim, sam][index]!,
          channelId: IDS.counting,
          messageId: snowflake(),
          countedAt: new Date(started.getTime() + (number / 6071) * 230 * DAY),
        })),
      },
    },
  });
  const stats = [
    { userId: alex, counted: 2145, mistakes: 3 },
    { userId: sam, counted: 1820, mistakes: 7 },
    { userId: robin, counted: 1204, mistakes: 12 },
    { userId: kim, counted: 702, mistakes: 1 },
    { userId: jo, counted: 200, mistakes: 0 },
  ];
  await prisma.countingUser.createMany({ data: stats.map((stat) => ({ guildId: IDS.guild, ...stat, lastCountedAt: ago(HOUR) })) });
}

/** Leveling turned on, with members at different levels, for the rank card and leaderboard. */
async function seedLeveling() {
  await prisma.guildLeveling.create({ data: { guildId: IDS.guild, enabled: true, publicLeaderboard: true } });
  await prisma.user.createMany({ data: USERS.map((user) => ({ userId: user.id })), skipDuplicates: true });
  const xp = [48_250, 31_900, 12_400, 5_300, 900];
  await prisma.level.createMany({ data: USERS.map((user, index) => ({ guildId: IDS.guild, userId: user.id, xp: xp[index]! })) });
}

/** The rounds servers have, one more that's 3 days long, and XP from today. */
async function seedRounds() {
  await seedLeveling();
  await prisma.guildLeveling.update({ where: { guildId: IDS.guild }, data: { winnersChannelId: IDS.general } });
  const rounds = [...defaultRounds(new Date()), { every: 3, unit: 'days' as const, startedAt: startOf('days', new Date()) }];
  await prisma.levelingRound.createMany({ data: rounds.map((round) => ({ ...round, id: `preview-round-${round.unit}`, guildId: IDS.guild })) });
  const day = startOf('days', new Date());
  await prisma.levelingDay.createMany({ data: USERS.map((user, index) => ({ guildId: IDS.guild, userId: user.id, day, xp: 900 - index * 150 })) });
}

/** A member with a history: warns and timeouts, one ended early and one removed, more than fit on a page. */
async function seedCases() {
  const cases = [
    { type: 'warn', reason: 'Spamming links in #general', at: 40 * DAY },
    { type: 'timeout', reason: null, at: 30 * DAY, expiresAt: ago(29 * DAY) },
    { type: 'timeout', reason: 'Arguing in #general', at: 29 * DAY, expiresAt: ago(28 * DAY), endedAt: ago(29 * DAY - HOUR) },
    { type: 'untimeout', reason: null, at: 29 * DAY - HOUR },
    { type: 'warn', reason: 'again', at: 28 * DAY },
    { type: 'warn', reason: "Posting someone else's friend code", at: 20 * DAY },
    { type: 'timeout', reason: null, at: 10 * DAY, expiresAt: ago(9 * DAY) },
  ] as const;
  await prisma.guild.update({ where: { guildId: IDS.guild }, data: { caseCount: cases.length } });
  await prisma.modCase.createMany({
    data: cases.map((value, index) => ({
      guildId: IDS.guild,
      number: index + 1,
      type: value.type,
      userId: sam,
      moderatorId: alex,
      reason: value.reason,
      expiresAt: 'expiresAt' in value ? value.expiresAt : null,
      endedAt: 'endedAt' in value ? value.endedAt : null,
      createdAt: ago(value.at),
    })),
  });
}

/** Welcome and leave messages in the general channel, with the default text. */
async function seedWelcome() {
  await prisma.welcomeMessage.createMany({
    data: [
      { guildId: IDS.guild, kind: 'welcome', channelId: IDS.general },
      { guildId: IDS.guild, kind: 'leave', channelId: IDS.general },
    ],
  });
}

/** Trainer for new members and Bots for bots. */
async function seedJoinRoles() {
  await prisma.joinRoles.create({ data: { guildId: IDS.guild, memberRoleIds: [IDS.trainerRole], botRoleIds: [IDS.botsRole] } });
}

/** A role menu with buttons, not posted yet, under a known ID so the steps can pick it. */
async function seedRoleMenu() {
  await prisma.reactionRoleMenu.create({
    data: { id: 'preview-menu', guildId: IDS.guild, channelId: IDS.general, name: 'Trainers', roles: { create: [{ emoji: '🔴', roleId: IDS.trainerRole }] } },
  });
}

/** Every log in the logs channel. */
async function seedLogs() {
  await prisma.guildLogs.create({ data: { guildId: IDS.guild, defaultChannelId: IDS.logs } });
}

/** A starboard that posts a message once it has one star. */
async function seedStarboard() {
  await prisma.guildStarboard.create({ data: { guildId: IDS.guild, channelId: IDS.starboard, threshold: 1 } });
}

/** A made-up picture for a custom message, as uploads can't be made in previews: a soft gradient with a few circles. */
function drawPicture(width: number, height: number, colors: [string, string]): Uint8Array<ArrayBuffer> {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  for (const [x, y, r] of [
    [0.2, 0.35, 0.18],
    [0.55, 0.7, 0.12],
    [0.8, 0.3, 0.22],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x * width, y * height, r * Math.min(width, height) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return new Uint8Array(canvas.toBuffer('image/png'));
}

/**
 * Two custom messages, not posted yet, under known IDs so the steps can pick them: rules with a picture, a button that shows the German
 * rules, a banner and a row of buttons, and the German rules, only shown by that button, which are published already.
 */
async function seedCustomMessages() {
  const files = [
    { id: 'preview-logo', name: 'logo.png', data: drawPicture(256, 256, ['#f9a8d4', '#a5b4fc']) },
    { id: 'preview-banner', name: 'banner.png', data: drawPicture(1200, 400, ['#a5f3fc', '#c4b5fd']) },
  ];
  for (const file of files) await prisma.messageFile.create({ data: { ...file, guildId: IDS.guild, contentType: 'image/png', size: file.data.byteLength } });

  const box = (id: string, blocks: Block[]): Box => ({ id, type: 'box', color: 0x3b4cca, spoiler: false, blocks });
  const rules: MessageContent = {
    parts: [
      box('box', [
        {
          id: 'intro',
          type: 'text',
          text: '## Welcome to Poké Trainers!\nWe trade, battle and raid together. Read the rules below, then grab your roles.',
          accessory: { type: 'picture', picture: { id: 'logo', source: { upload: 'preview-logo' }, description: 'The server logo', spoiler: false } },
        },
        { id: 'line', type: 'divider', line: true, spacing: 'small' },
        {
          id: 'rules',
          type: 'text',
          text: '### Rules\n1. Be kind to everyone.\n2. No scams: trade in the game only.\n3. Put spoilers in spoiler tags.',
          accessory: {
            type: 'button',
            button: { id: 'german', label: 'Deutsch', emoji: '🇩🇪', color: 'secondary', action: { type: 'message', messageId: 'preview-rules-de' } },
          },
        },
        { id: 'banner', type: 'pictures', pictures: [{ id: 'banner', source: { upload: 'preview-banner' }, description: null, spoiler: false }] },
        {
          id: 'links',
          type: 'buttons',
          buttons: [
            { id: 'site', label: 'Website', emoji: null, color: 'secondary', action: { type: 'link', url: 'https://example.com' } },
            { id: 'raid', label: 'Raid pings', emoji: '🔔', color: 'success', action: { type: 'role', roleId: IDS.trainerRole, mode: 'toggle' } },
          ],
        },
      ]),
    ],
  };
  const german: MessageContent = {
    parts: [
      box('box', [
        {
          id: 'regeln',
          type: 'text',
          text: '### Regeln\n1. Sei nett zu allen.\n2. Kein Betrug: getauscht wird nur im Spiel.\n3. Spoiler gehören in Spoiler-Tags.',
          accessory: null,
        },
      ]),
    ],
  };
  const json = (content: MessageContent) => content as unknown as object;
  const posted = new Date();
  await prisma.customMessage.create({ data: { id: 'preview-rules', guildId: IDS.guild, name: 'Rules', channelId: IDS.general, draft: json(rules) } });
  await prisma.customMessage.create({
    data: { id: 'preview-rules-de', guildId: IDS.guild, name: 'Regeln (DE)', draft: json(german), published: json(german), editedAt: posted, postedAt: posted },
  });
}

/** An embed with all of its parts, a link button, and a button only its own bot can answer. */
const OTHER_BOT_MESSAGE: MessageBody = {
  content: `Please read this, <@&${IDS.trainerRole}>!`,
  embeds: [
    {
      color: 0x57f287,
      author: { name: 'Staff team' },
      title: 'Server rules',
      url: 'https://example.com/rules',
      description: 'Welcome! Keep these in mind so everyone has a good time here.',
      fields: [
        { name: 'Be kind', value: 'No insults, no harassment.', inline: true },
        { name: 'No scams', value: 'Trade in the game only.', inline: true },
      ],
      thumbnail: { url: 'https://example.com/logo.png' },
      image: { url: 'https://example.com/banner.png' },
      footer: { text: 'Last changed by the staff team', icon_url: 'https://example.com/icon.png' },
    },
  ],
  components: [
    {
      type: ComponentType.ActionRow,
      components: [
        { type: ComponentType.Button, style: ButtonStyle.Link, label: 'Website', url: 'https://example.com' },
        { type: ComponentType.Button, style: ButtonStyle.Success, label: 'Accept', custom_id: 'accept' },
      ],
    },
  ],
};

/** Two tags, one only a text and one with a button, as the dashboard makes them. */
async function seedTags() {
  const text = (id: string, value: string) =>
    ({
      parts: [{ id, type: 'box', color: null, spoiler: false, blocks: [{ id: `${id}-text`, type: 'text', text: value, accessory: null }] }],
    }) satisfies MessageContent as unknown as Prisma.InputJsonObject;
  await prisma.guild.upsert({ where: { guildId: IDS.guild }, update: {}, create: { guildId: IDS.guild } });
  await prisma.tag.createMany({
    data: [
      { guildId: IDS.guild, name: 'rules', commandId: '1240000000000000900', content: text('rules', '## Server rules\nBe kind, and keep it on topic.') },
      {
        guildId: IDS.guild,
        name: 'friend-codes',
        content: text('codes', 'Share yours with `/friendcode set`, and find others with `/friendcode list`.'),
      },
    ],
  });
}

/** A stats channel counting members, on the voice channel. */
async function seedStatsChannels() {
  await prisma.guild.upsert({ where: { guildId: IDS.guild }, update: {}, create: { guildId: IDS.guild } });
  await prisma.statsChannel.create({ data: { id: 'stats-members', guildId: IDS.guild, channelId: IDS.voice, kind: 'members', name: 'Members: {count}' } });
}

const dataUrl = (type: string, data: string | Uint8Array) => `data:${type};base64,${Buffer.from(data as string).toString('base64')}`;
const SCREENSHOT = dataUrl('image/png', drawPicture(640, 280, ['#fca5a5', '#fcd34d']));

export const SCENES: Scene[] = [
  {
    name: 'giveaway-list',
    description: 'The giveaway list, a giveaway from it, and the ended ones',
    seed: seedGiveaways,
    steps: [{ command: '/giveaway list' }, { click: 'Manage' }, { click: 'Back' }, { click: 'gwm:list:ended:0:tab' }],
  },
  {
    name: 'giveaway-on-message',
    description: 'A giveaway on an announcement that is already there, entered by reacting to it, and its draw',
    steps: [
      { say: '## Winter event\nReact with 🎉 for a chance to win a Shiny Charizard!', as: alex },
      { react: '🎉', on: 'Winter event', as: sam },
      { app: 'Giveaway', on: 'Winter event' },
      { submit: { prize: 'Shiny Charizard', duration: '3d', winners: '1', emoji: '🎉' } },
      { click: 'Start' },
      { react: '🎉', on: 'Winter event', as: robin },
      { react: '🎉', on: 'Winter event', as: kim },
      { react: '❤️', on: 'Winter event', as: jo },
      { app: 'Giveaway', on: 'Winter event' },
      {
        label: 'The giveaway ends',
        run: async (client) => {
          const guild = client.guilds.cache.get(IDS.guild)!;
          const { id } = await prisma.giveaway.findFirstOrThrow({ where: { status: 'active' } });
          await endGiveaway(guild, (await getGiveaway(IDS.guild, id))!, alex);
        },
      },
    ],
  },
  {
    name: 'suggestion-list',
    description: 'The suggestion list, a suggestion from it, changing its status, deleting it, and deleting all denied ones',
    seed: seedSuggestions,
    steps: [
      { command: '/suggestion-config list' },
      { click: 'sgm:list:all:1' },
      { click: 'Manage' },
      { click: 'Change status' },
      { submit: { status: 'planned', reason: 'After the raid nights.' } },
      { click: 'Delete' },
      { click: 'Keep the post' },
      { select: 'sgm:filter', values: ['denied'] },
      { click: 'Delete all 2' },
    ],
  },
  {
    name: 'counting',
    description: "The counting game and a member's stats",
    seed: seedCounting,
    steps: [{ command: '/counting info' }, { command: '/counting user' }],
  },
  {
    name: 'role-tools',
    description: 'Random members picked and given a role, then a role given to everyone and taken away again',
    steps: [
      { command: '/role random', options: { role: IDS.everyone, count: 2, give: IDS.trainerRole } },
      { command: '/role give', options: { role: IDS.botsRole, members: 'humans' } },
      { click: startId({ action: 'give', roleId: IDS.botsRole, target: 'humans', withRoleId: null }) },
      { run: postRunningRoleJob, label: 'A role being given to many members, once its message stopped following it' },
      { command: '/role give', options: { role: IDS.trainerRole, members: 'role' } },
    ],
  },
  {
    name: 'tags',
    description: 'Suggestions for /tag, a tag posted for someone, and the list of tags',
    seed: seedTags,
    steps: [
      { type: '/tag', option: 'name' },
      { command: '/tag', options: { name: 'rules', for: USERS[1]!.id } },
      { command: '/tag-config edit' },
      { command: '/tag-config edit', options: { tag: 'rules' } },
    ],
  },
  {
    name: 'ticket-closed-category',
    description: 'A ticket that moves to another category when it closes, and back when it opens again',
    channels: TICKET_CHANNELS,
    sidebar: true,
    seed: seedTickets,
    steps: [
      postTicketPanel,
      { click: 'Support' },
      { command: '/ticket close', options: { reason: 'All done' }, channel: 'made' },
      { command: '/ticket reopen', channel: 'made' },
    ],
  },
  {
    name: 'ticket-category-full',
    description: 'No room for another ticket, in the category they open in',
    channels: [...TICKET_CHANNELS, ...filled(TICKETS)],
    seed: seedTickets,
    steps: [postTicketPanel, { click: 'Support' }],
  },
  {
    name: 'ticket-closed-category-full',
    description: 'A closed ticket that stays where it is, as there is no room for it in the category for closed ones',
    channels: [...TICKET_CHANNELS, ...filled(CLOSED_TICKETS)],
    seed: seedTickets,
    steps: [postTicketPanel, { click: 'Support' }, { command: '/ticket close', options: { reason: 'All done' }, channel: 'made' }],
  },
  {
    name: 'modmail',
    description: 'A member writes to the staff by DM, who answer in a thread, claim and close it',
    channels: MODMAIL_CHANNELS,
    seed: seedModmail,
    steps: [
      { say: 'Hi! Someone keeps sending me links to a fake Pokémon giveaway. What should I do?', as: sam, channel: 'dm' },
      { click: 'modmail:send', as: sam },
      { say: 'Thanks for telling us! Who is it, and do you still have the messages?', channel: 'made' },
      { say: '// Sounds like the same one as last week', channel: 'made' },
      { say: "It's Jo. I didn't delete anything.", as: sam, channel: 'dm', answers: 'Who is it' },
      { edit: "It's Jo", to: "It's Jo, since yesterday. I didn't delete anything.", as: sam, channel: 'dm' },
      { click: 'modmail:claim' },
      { click: 'modmail:close' },
      { submit: { text: 'Jo was banned. Thanks for the report!' } },
      { click: '5', as: sam },
    ],
  },
  {
    name: 'modmail-servers',
    description: "A member's side of modmail on several servers: picking one, then writing with two of them at once",
    channels: MODMAIL_CHANNELS,
    servers: MODMAIL_SERVERS,
    dmsOf: robin,
    seed: () => seedModmailServers(MODMAIL_SERVERS),
    steps: [
      { say: 'Hi! My trade got stuck, can someone help?', as: robin, channel: 'dm' },
      { open: 'modmail:pick', as: robin },
      { select: 'modmail:pick', values: [MODMAIL_SERVERS[0]!.id], as: robin },
      { say: 'Sure! Who was it with?', channel: 'made' },
      { say: 'It was with Kim, about an hour ago', as: robin, channel: 'dm' },
      { command: '/modmail', as: robin, channel: 'dm' },
      { select: 'modmail:pick', values: [MODMAIL_SERVERS[1]!.id], as: robin },
      { submit: { text: 'When is the next shiny hunt?' }, as: robin },
      { say: 'Kim is online again!', as: robin, channel: 'dm' },
      { select: 'modmail:pick', values: [MODMAIL_SERVERS[0]!.id], as: robin },
      { say: 'And it worked, thank you!', as: robin, channel: 'dm', answers: 'Who was it with' },
    ],
  },
  {
    name: 'modmail-many-servers',
    description: 'Modmail for a member of more servers than fit in one select, which has pages',
    channels: MODMAIL_CHANNELS,
    servers: MANY_MODMAIL_SERVERS,
    dmsOf: robin,
    seed: () => seedModmailServers(MANY_MODMAIL_SERVERS),
    steps: [
      { say: 'Hi! Can someone help me?', as: robin, channel: 'dm' },
      { click: 'modmail:page', as: robin },
      { open: 'modmail:pick', as: robin },
      { select: 'modmail:pick', values: [MANY_MODMAIL_SERVERS.at(-1)!.id], as: robin },
    ],
  },
  {
    name: 'modmail-files',
    description: 'Pictures and other files sent both ways, and one too big for the bot to send on',
    channels: MODMAIL_CHANNELS,
    seed: seedModmail,
    steps: [
      { say: 'This is what they sent me', as: sam, channel: 'dm', files: { 'screenshot.png': SCREENSHOT, 'chat.txt': dataUrl('text/plain', 'Free shinies!') } },
      { click: 'modmail:send', as: sam },
      { say: 'Thanks! Here is how to report them', channel: 'made', files: { 'how-to.png': SCREENSHOT, 'rules.pdf': dataUrl('application/pdf', '%PDF-1.4') } },
      { say: '', as: sam, channel: 'dm', files: { 'only-a-picture.png': SCREENSHOT } },
      { say: 'And a video of it', as: sam, channel: 'dm', files: { 'recording.mp4': dataUrl('video/mp4', new Uint8Array(DiscordLimits.uploadSize + 1)) } },
    ],
  },
  {
    name: 'modmail-commands',
    description: 'Writing to the staff with a command, and the staff writing first and blocking someone',
    channels: MODMAIL_CHANNELS,
    seed: seedModmail,
    steps: [
      { command: '/modmail', as: sam },
      { submit: { text: 'Can I get the Trainer role?' }, as: sam },
      { command: '/modmail-staff write', options: { user: kim } },
      { submit: { text: 'Hi Kim, you won the giveaway! Which prize would you like?' } },
      { command: '/modmail-staff block', options: { user: sam } },
      { command: '/modmail-staff blocked' },
      { command: '/modmail', as: sam },
      { say: 'Hello?', as: sam, channel: 'dm' },
    ],
  },
  {
    name: 'modmail-settings',
    description: "Modmail's settings before a channel is picked",
    channels: MODMAIL_CHANNELS,
    steps: [{ command: '/modmail-config settings' }],
  },
  {
    name: 'stats-channels',
    description: 'The list of stats channels and the settings of one',
    seed: seedStatsChannels,
    steps: [{ command: '/stats-config settings' }, { select: 'Pick one to change', values: ['stats-members'] }],
  },
  {
    name: 'social-alerts',
    description: 'Alerts of each platform with their default messages, about the newest real videos, streams and posts',
    seed: seedSocialAlerts,
    steps: [
      {
        label: 'A new YouTube video, pinging a role',
        run: async (client) => postAlert(client, 'alert-youtube', await newestOf('youtube', 'UCSJ4gkVC6NrvII8umztf0Ow', 'video')),
      },
      { label: 'A YouTube stream that starts', run: async (client) => postAlert(client, 'alert-youtube', await youtubeStream()) },
      { label: 'A Twitch stream that starts', run: async (client) => postAlert(client, 'alert-twitch', await newestOf('twitch', '45044816', 'stream')) },
      { label: 'A new Twitch highlight', run: async (client) => postAlert(client, 'alert-twitch', await newestOf('twitch', '45044816', 'video')) },
      {
        label: 'A Bluesky post',
        run: async (client) => postAlert(client, 'alert-bluesky', await newestOf('bluesky', 'did:plc:z72i7hdynmk6r22z27h6tvur', 'post')),
      },
      {
        label: 'A blog entry from a feed',
        run: async (client) => postAlert(client, 'alert-rss', await newestOf('rss', 'https://blog.rust-lang.org/feed.xml', 'post')),
      },
      { label: 'A new single', run: async (client) => postAlert(client, 'alert-music', await newestOf('music', '159260351', 'post')) },
      {
        label: 'A new podcast episode',
        run: async (client) => postAlert(client, 'alert-podcast', await newestOf('podcast', 'https://feeds.simplecast.com/54nAGcIl', 'post')),
      },
    ],
  },
  {
    name: 'help',
    description: 'The command picker, the help menu, its categories and one of them',
    steps: [{ type: '/' }, { command: '/help' }, { open: 'Pick a category' }, { select: 'Pick a category', values: ['pokemon'] }],
  },
  {
    name: 'pokedex',
    description: 'The suggestions while typing a Pokémon, and a Pokémon in the Pokédex, from PokeAPI',
    steps: [
      { type: '/pokedex', option: 'pokemon' },
      { command: '/pokedex', options: { pokemon: 'charizard' } },
    ],
  },
  {
    name: 'leveling',
    description: 'A rank card and the leaderboard',
    seed: seedLeveling,
    steps: [{ command: '/rank' }, { command: '/leaderboard' }],
  },
  {
    name: 'rounds',
    description: 'The leaderboards that start over: their list, the settings of one, deleting it, and its leaderboard',
    seed: seedRounds,
    steps: [
      { command: '/leveling-config rounds' },
      { click: 'New Round' },
      { submit: { every: '2', unit: 'weeks', name: 'Chat Cup' } },
      { click: 'All Rounds' },
      { select: 'Change a round', values: ['preview-round-days'] },
      { click: 'Delete Round' },
      { click: 'Delete' },
      { type: '/leaderboard', option: 'period' },
      { command: '/leaderboard', options: { period: 'preview-round-weeks', text: true } },
      { command: '/rank' },
    ],
  },
  {
    name: 'privacy',
    description: 'Your data, and hiding from the leaderboards on the website',
    steps: [{ command: '/privacy' }, { click: 'Hide me' }],
  },
  {
    name: 'moderation',
    description: 'Warning a member with a history, and their cases',
    seed: seedCases,
    steps: [
      { command: '/warn', options: { member: sam, reason: 'Spamming links in #general', dm: false } },
      { command: '/cases', options: { user: sam } },
    ],
  },
  {
    name: 'welcome',
    description: 'A welcome message when someone joins, and a leave message when they go',
    seed: seedWelcome,
    steps: [{ join: kim }, { leave: kim }],
  },
  {
    name: 'welcome-card',
    description: 'Picking a drawn card for the welcome message in /welcome-config, and the message with it when someone joins',
    seed: seedWelcome,
    steps: [{ command: '/welcome-config settings' }, { select: 'settings:welcome:welcome:welcomeCard', values: ['sunset'] }, { join: kim }],
  },
  {
    name: 'join-roles',
    description: 'The join roles page of /welcome-config, and giving them to members who were already there',
    seed: seedJoinRoles,
    steps: [
      { command: '/welcome-config settings' },
      { select: 'settings:welcome:welcome:_page', values: ['roles'] },
      { click: 'Give to Members Already Here' },
      { click: 'Give Roles' },
    ],
  },
  {
    name: 'role-menus',
    description: 'The list of role menus, a menu with buttons, its general settings, and posting it',
    seed: seedRoleMenu,
    steps: [
      { command: '/role-menu-config settings' },
      { select: 'Pick a menu to change it', values: ['preview-menu'] },
      { select: 'settings:rolemenu-preview-menu:roles:_page', values: ['general'] },
      { click: 'Post again' },
    ],
  },
  {
    name: 'reaction-menu',
    description: 'A role menu with reactions on an existing message: creating it, adding a role, a member reacting, and the list',
    seed: seedRoleMenu,
    steps: [
      { say: 'Welcome! Read the rules in the pins, then react below to get your roles.' },
      { command: '/role-menu-config create', options: { name: 'Rules', message: '{{link:Read the rules}}' } },
      { select: 'Add a role, or pick one to change it', values: [IDS.trainerRole] },
      { submit: { value: '✅' } },
      { select: 'settings:rolemenu-', values: ['general'] },
      { react: '✅', on: 'Read the rules', as: sam },
      { command: '/role-menu-config settings' },
    ],
  },
  {
    name: 'bot-profile',
    description: "The bot's profile from the member list, with its description from listing/description.txt",
    sidebar: true,
    steps: [{ profile: IDS.bot }],
  },
  {
    name: 'bot-look',
    description: "The bot look panel, the popup for its avatar, and a nickname of the server's own",
    steps: [
      { command: '/bot-look-config settings' },
      { click: 'settings:bot-look:_:avatar:-:-' },
      { submit: {} },
      { click: 'settings:bot-look:_:nickname:-:-' },
      { submit: { value: 'Professor Poke' } },
    ],
  },
  {
    name: 'member-profile',
    description: "A member's profile from the member list, as the owner sees it and as a member who may not moderate",
    sidebar: true,
    steps: [{ profile: robin }, { profile: robin, as: sam }],
  },
  {
    name: 'message-logs',
    description: 'The logs of a message being edited and deleted',
    seed: seedLogs,
    sidebar: true,
    steps: [
      { say: 'Does anyone want to trade a shiny Eevee?', as: sam },
      { edit: 'shiny Eevee', to: 'Does anyone want to trade a shiny Vulpix?' },
      { delete: 'shiny Vulpix' },
    ],
  },
  {
    name: 'starboard',
    description: 'A message posted to the starboard once it has a star',
    seed: seedStarboard,
    steps: [
      { say: 'I finally caught a shiny Rayquaza!', as: sam },
      { react: '⭐', on: 'shiny Rayquaza' },
    ],
  },
  {
    name: 'message-builder',
    description: 'The list of custom messages, a message with all kinds of blocks, its preview, posting it, and changing a text before updating it',
    seed: seedCustomMessages,
    steps: [
      { command: '/message-config edit' },
      { click: 'cmsgcfg:open:preview-rules' },
      { click: 'Preview' },
      { click: 'Post' },
      { click: 'cmsgcfg:box:preview-rules:box' },
      { click: 'cmsgcfg:block:preview-rules:rules' },
      { click: 'cmsgcfg:edit:preview-rules:rules' },
      { submit: { text: '### Rules\n1. Be kind to everyone.\n2. No scams: trade in the game only.\n3. Put spoilers in spoiler tags.\n4. Have fun!' } },
      { click: 'cmsgcfg:box:preview-rules:box' },
      { click: 'cmsgcfg:open:preview-rules' },
      { click: 'Update' },
    ],
  },
  {
    name: 'message-builder-buttons',
    description: "A block of buttons, a role button's form, and members pressing the buttons of a posted message",
    seed: seedCustomMessages,
    steps: [
      { command: '/message-config edit', options: { message: 'preview-rules' } },
      { click: 'Post' },
      { click: 'cmsgcfg:box:preview-rules:box' },
      { click: 'cmsgcfg:block:preview-rules:links' },
      { click: 'cmsgcfg:item:preview-rules:links:raid' },
      { submit: { mode: 'give' } },
      { click: 'Deutsch' },
      { click: 'Raid pings' },
    ],
  },
  {
    name: 'message-builder-pictures',
    description: 'A block of pictures getting more than fit on a page, with its pages, and the form of one picture',
    seed: seedCustomMessages,
    steps: [
      { command: '/message-config edit', options: { message: 'preview-rules' } },
      { click: 'cmsgcfg:box:preview-rules:box' },
      { click: 'cmsgcfg:block:preview-rules:banner' },
      { click: 'Add pictures' },
      { submit: { links: [1, 2, 3, 4, 5, 6].map((n) => `https://example.com/raid-${n}.png`).join('\n') } },
      { click: 'cmsgcfg:block:preview-rules:banner:0:' },
      { click: 'cmsgcfg:item:preview-rules:banner:banner' },
    ],
  },
  {
    name: 'message-builder-boxes',
    description: 'A box of blocks with its spoiler and a block added to it, a second box, and moving a block out of a box',
    seed: seedCustomMessages,
    steps: [
      { command: '/message-config edit', options: { message: 'preview-rules' } },
      { click: 'cmsgcfg:box:preview-rules:box' },
      { click: 'cmsgcfg:box-spoiler:preview-rules:box' },
      { select: 'Add a block to the box', values: ['text'] },
      { submit: { text: '-# Questions? Ask the staff team.' } },
      { click: 'cmsgcfg:open:preview-rules' },
      { select: 'Add a block', values: ['box'] },
      { click: 'cmsgcfg:box:preview-rules:box' },
      { click: 'cmsgcfg:block:preview-rules:links' },
      { select: 'cmsgcfg:place:preview-rules:links', values: ['outside'] },
      { click: 'cmsgcfg:open:preview-rules' },
    ],
  },
  {
    name: 'message-builder-create',
    description: 'Creating a message: adding a text, a divider and a link button, posting it, its settings, and deleting it',
    steps: [
      { command: '/message-config create', options: { name: 'Event night', channel: IDS.general } },
      { select: 'Add a block', values: ['text'] },
      { submit: { text: '## Event night\nJoin us on Friday at 8 pm for a community raid hour!' } },
      { select: 'Add a block', values: ['divider'] },
      { select: 'Add a block', values: ['button-link'] },
      { submit: { label: 'Add to calendar', emoji: '📅', link: 'https://example.com/event' } },
      { click: 'Post' },
      { click: 'Settings' },
      { click: 'Delete message' },
      { click: 'cmsgcfg:confirm-delete:' },
    ],
  },
  {
    name: 'message-builder-copy',
    description: "Copying another bot's message: its Apps menu, the copy with what's missing from it, its preview, and copying by link",
    steps: [
      { post: OTHER_BOT_MESSAGE },
      { app: 'Edit message', on: 'icon.png' },
      { submit: {} },
      { click: 'Preview' },
      { app: 'Edit message', on: 'icon.png', locale: 'de' },
      { submit: {}, locale: 'de' },
      { command: '/message-config create', options: { name: 'Rules', copy: 'https://example.com' } },
      { command: '/message-config create', options: { name: 'Rules', copy: '{{link:icon.png}}' } },
      { click: 'All messages' },
      { click: 'New message' },
    ],
  },
  {
    name: 'feedback',
    description: 'Reporting a bug, the DM the developers get, and the answer and new status',
    steps: [
      { command: '/feedback', as: sam },
      { command: '/feedback', as: sam, locale: 'de' },
      {
        run: async (client) => {
          const feedback = await createFeedback({
            kind: 'bug',
            title: 'The rank card shows the wrong level',
            text: "I used /rank right after I leveled up, and it still showed level 11.\n\nThe leaderboard has it right, there I'm level 12.",
            authorId: sam,
            locale: 'en-US',
            guildId: IDS.guild,
            website: false,
          });
          // The made-up developer isn't on the server, so it's sent to someone who is
          const send = (message: ResponsePayload) => client.users.send(alex, message);
          const t = getTranslate('en');
          await send(buildFeedbackSent(feedback, t));
          await send(buildNewFeedback(feedback, client.guilds.cache.get(IDS.guild)!, t));
          await send(buildFeedbackReply(feedback, 'It also happens with the menu on my name.', t));
          await send(buildFeedbackAnswer({ ...feedback, status: 'accepted' }, 'Thanks, I can see it too. Does it fix itself after a minute?', t));
          await send(buildFeedbackAnswer({ ...feedback, status: 'done' }, null, t));
          await send(
            buildFeedbackAnswer(
              { ...feedback, kind: 'feature', title: 'Rangkarte mit eigenem Hintergrund', status: 'declined' },
              'Das wird leider zu langsam.',
              getTranslate('de'),
            ),
          );
          await prisma.feedback.deleteMany();
        },
        label: 'Everything the bot sends about a report',
      },
    ],
  },
  {
    name: 'blacklist',
    description: 'What someone on the blacklist is told, the DM about an appeal, and the one to the owner of a server the bot leaves',
    steps: [
      {
        run: async (client) => {
          await addToBlacklist(client, {
            kind: 'user',
            targetId: sam,
            moderatorId: alex,
            reason: 'Spammed the counting channel with a script.',
            expiresAt: from(7 * DAY),
          });
        },
        label: 'Sam is put on the blacklist',
      },
      { command: '/rank', as: sam },
      { command: '/rank', as: sam, locale: 'de' },
      {
        run: async (client) => {
          // The made-up developer isn't on the server, so it's sent to someone who is
          const entry = await getLatestUserEntry(sam);
          if (entry)
            await client.users.send(
              alex,
              buildAppealDm(entry, sam, "I'm sorry, I only wanted to see how high it goes. I deleted the script.", getTranslate('en')),
            );
        },
        label: 'The developers hear about an appeal',
      },
      {
        run: async (client) => {
          // The made-up server stays for the next scenes
          client.guilds.cache.get(IDS.guild)!.leave = function () {
            return Promise.resolve(this);
          };
          await addToBlacklist(client, { kind: 'server', targetId: IDS.guild, moderatorId: alex, reason: 'Made for scam links.', expiresAt: null });
          // It's remembered outside the database, which the next scene would run into
          await prisma.blacklistEntry.deleteMany();
          await loadBlacklist();
        },
        label: 'The server is put on the blacklist, and the bot leaves',
      },
    ],
  },
];
