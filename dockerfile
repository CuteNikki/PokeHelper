FROM oven/bun:1-alpine AS base
WORKDIR /app

# Not as root. Its own user installs everything too, so Prisma can still fetch
# its migrations engine into node_modules when a migration is run. The logs
# folder mounted from the host has to belong to the same user, 1000
RUN chown bun:bun /app
USER bun

COPY --chown=bun:bun package.json bun.lock* ./

COPY --chown=bun:bun prisma ./prisma/

# Prisma's migrations engine isn't needed to generate its client, nor by the
# bot. Saying it's there keeps Prisma from downloading it as it installs and
# generates, which from Docker's network, with no IPv6, can time out. Only for
# the build, so a migration run by hand in the container gets the real engine
ARG PRISMA_SCHEMA_ENGINE_BINARY=/bin/true

# Only what the bot runs with. The Prisma CLI is among it, for migrations run
# in the container, and so is pino-pretty, which the logs are written with
RUN bun install --frozen-lockfile --production

RUN bunx prisma generate

COPY --chown=bun:bun . .

CMD ["bun", "run", "src/index.ts"]
