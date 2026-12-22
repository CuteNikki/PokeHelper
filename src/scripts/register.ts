import { REST } from 'discord.js';

import type { Command } from 'classes/base/command';

import { prisma } from 'database/index';

import { registerCommands } from 'utility/commandRegistration';
import { getFilesFrom } from 'utility/files';
import { initI18Next } from 'utility/i18next';
import { logger } from 'utility/logger';
import { tagCommandsOf } from 'utility/tagCommands';
import { isValidCommand } from 'loading/commands';

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const DISCORD_ID = process.env.DISCORD_ID;
const DEV_GUILD_ID = process.env.DEV_GUILD_ID;

if (!DISCORD_TOKEN || !DISCORD_ID) {
  throw new Error('DISCORD_TOKEN or DISCORD_ID is not set in the environment variables.');
}

logger.info('Registering commands...');

const filePaths = await getFilesFrom('src/handlers/commands');

const commands: Command[] = [];

await Promise.all(
  filePaths.map(async (filePath) => {
    const command = ((await import(`${filePath}?update=${Date.now()}`)) as { default: unknown }).default;

    if (isValidCommand(command)) {
      commands.push(command);
    } else {
      logger.warn(`Invalid command found in file: ${filePath}. Skipping registration.`);
    }
  }),
);

logger.info(`Successfully loaded ${commands.length} commands from ${filePaths.length} files.`);

try {
  // The texts of tags' own commands
  await initI18Next();
  const result = await registerCommands(
    new REST().setToken(DISCORD_TOKEN),
    DISCORD_ID,
    commands,
    DEV_GUILD_ID,
    DEV_GUILD_ID ? await tagCommandsOf(DEV_GUILD_ID) : [],
  );
  logger.info(`Successfully registered ${result.global} commands.`);
  if (result.dev === null) {
    logger.warn('DEV_GUILD_ID is not set, so the developer commands were not registered.');
  } else {
    logger.info(`Successfully registered ${result.dev} developer commands in the developer server.`);
  }
} catch (error) {
  logger.error(error, 'Failed to register commands:');
  // So a deploy script running this stops, instead of going on as if the commands were registered
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

// The database's pool keeps connections open, which would keep this running. The exit code stays the one set above
process.exit();
