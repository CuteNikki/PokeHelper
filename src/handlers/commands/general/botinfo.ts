import { readFile } from 'node:fs/promises';
import os from 'node:os';

import {
  bold,
  ContainerBuilder,
  heading,
  HeadingLevel,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SlashCommandBuilder,
  Team,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  userMention,
  version as discordJsVersion,
} from 'discord.js';

import type { ExtendedClient } from 'classes/base/client';
import { Command } from 'classes/base/command';

import { getDatabaseLatency } from 'database/index';

import { formatDuration, formatNumber, SECOND } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import { processorName } from 'utility/processor';
import { quietMessageOf } from 'utility/response';
import { ThemeColors } from 'utility/theme';

import { Prisma } from 'generated/prisma/client';

/** Where the system the bot runs on says what it is. In a container that's its own, so the host's file can be mounted here instead. */
const HOST_OS_RELEASE = '/host/os-release';
const OS_RELEASE = '/etc/os-release';

/** The name of the system, like Ubuntu 26.04.1 LTS, read once. The host's when it's mounted, otherwise the bot's own, or just Linux. */
const systemName = (async () => {
  for (const path of [HOST_OS_RELEASE, OS_RELEASE]) {
    const release = await readFile(path, 'utf8').catch(() => null);
    const name = release?.match(/^PRETTY_NAME="?([^"\n]+)"?$/m)?.[1];
    if (name) return name;
  }
  return os.type();
})();

/** Memory is shown with one decimal, like 1.5 GB. */
const ONE_DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

export default new Command({
  data: new SlashCommandBuilder().setName('botinfo').setDescription('Displays current status, host metrics, and statistics.'),

  async execute(interaction) {
    // Pinging the database and fetching the application can take a moment
    await interaction.deferReply();
    const t = getTranslate(interaction.locale);

    const dbLatency = await getDatabaseLatency();
    const wsPing = interaction.client.ws.ping;
    const pingText = wsPing >= 0 ? `${formatNumber(wsPing, t)} ms` : '...';

    const totalGuilds = interaction.client.guilds.cache.size;
    const totalUsers = interaction.client.guilds.cache.reduce((acc, guild) => acc + (guild.memberCount || 0), 0);

    const app = await interaction.client.application.fetch();
    const developer = app.owner ? (app.owner instanceof Team ? userMention(app.owner.ownerId!) : userMention(app.owner.id)) : t('botinfo.na');
    const createdTimestamp = Math.floor((interaction.client.user.createdTimestamp || 0) / 1000);

    const client = interaction.client as ExtendedClient;
    const commands = client.commands.filter((command) => command.options.data instanceof SlashCommandBuilder).size;

    // All of the bot's memory, not only what its JavaScript uses
    const processMb = formatNumber(process.memoryUsage.rss() / 1024 / 1024, t, ONE_DECIMAL);
    const totalMemBytes = os.totalmem();
    const usedMemBytes = totalMemBytes - os.freemem();

    // The system reports the usable memory, which is a bit less than what's installed as some is reserved by the hardware,
    // like 31.1 for 32 GB. Rounding up gives the installed amount
    const totalGb = Math.ceil(totalMemBytes / 1024 / 1024 / 1024);
    const usedGb = formatNumber(usedMemBytes / 1024 / 1024 / 1024, t, ONE_DECIMAL);
    const ramPercent = Math.round((usedMemBytes / totalMemBytes) * 100);

    const cpuModel = os.cpus()[0]?.model;
    const threads = os.cpus().length;
    const loadAvgRaw = os.loadavg()[0] || 0;
    const loadAvg = formatNumber(loadAvgRaw, t, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const cpuPercent = Math.min(Math.round((loadAvgRaw / threads) * 100), 100);
    const runtime = process.versions.bun ? `Bun v${process.versions.bun}` : `Node ${process.version}`;

    const sections = [
      [
        bold(t('botinfo.general.title')),
        t('botinfo.general.developer', { developer }),
        t('botinfo.general.created', { created: time(createdTimestamp, TimestampStyles.RelativeTime) }),
        t('botinfo.general.servers', { servers: formatNumber(totalGuilds, t) }),
        t('botinfo.general.members', { members: formatNumber(totalUsers, t) }),
        t('botinfo.general.commands', { commands: formatNumber(commands, t) }),
      ],
      [
        bold(t('botinfo.bot.title')),
        t('botinfo.bot.uptime', { time: formatDuration(process.uptime() * SECOND, t) }),
        t('botinfo.bot.gateway', { ping: pingText }),
        t('botinfo.bot.database', { latency: formatNumber(dbLatency, t) }),
        t('botinfo.bot.memory', { mb: processMb }),
      ],
      [
        bold(t('botinfo.server.title')),
        t('botinfo.server.system', { name: await systemName }),
        t('botinfo.server.kernel', { kernel: os.release(), arch: os.arch() }),
        t('botinfo.server.cpu', { model: cpuModel ? processorName(cpuModel) : t('botinfo.na'), count: threads }),
        t('botinfo.server.cpuLoad', { percent: formatNumber(cpuPercent, t), loadAvg }),
        t('botinfo.server.memory', { used: usedGb, total: formatNumber(totalGb, t), percent: formatNumber(ramPercent, t) }),
        t('botinfo.server.uptime', { time: formatDuration(os.uptime() * SECOND, t) }),
      ],
      [
        bold(t('botinfo.software.title')),
        t('botinfo.software.runtime', { runtime }),
        t('botinfo.software.nodeApi', { version: process.version }),
        t('botinfo.software.discordJs', { version: discordJsVersion }),
        t('botinfo.software.prisma', { version: Prisma.prismaVersion.client }),
      ],
    ];

    const container = new ContainerBuilder()
      .setAccentColor(ThemeColors.info)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(heading(t('botinfo.author', { username: interaction.client.user.username }), HeadingLevel.Three)),
      );
    for (const lines of sections) {
      container
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')));
    }

    // The developer is mentioned, but shouldn't be pinged whenever someone checks the bot's status
    await interaction.editReply(quietMessageOf(container));
  },
});
