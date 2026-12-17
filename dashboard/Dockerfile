# The website and dashboard, built from the repository's root, as it checks the types it shares with the bot's API.
# Built with Bun, run on Node: Next's own standalone server, with just what it needs.
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /app
# The bot's API types, which the dashboard imports from ../src, the cards' settings and the names of its themes they use
COPY src/api/types.ts src/api/types.ts
COPY src/utility/messages/types.ts src/utility/messages/types.ts
COPY src/utility/cards/card.ts src/utility/cards/card.ts
COPY art/themeNames.ts art/themeNames.ts
WORKDIR /app/dashboard
# Dependencies first, so a change to the code alone reuses them
COPY dashboard/package.json dashboard/bun.lock ./
RUN bun install --frozen-lockfile
COPY dashboard ./
RUN bun run build

FROM node:24-alpine
WORKDIR /app
# Next listens on HOSTNAME, which Docker sets to the container's id; every address instead
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
# Owned by node, as the server writes its cache into .next/cache
COPY --from=build --chown=node:node /app/dashboard/.next/standalone ./
COPY --from=build --chown=node:node /app/dashboard/.next/static ./.next/static
COPY --from=build --chown=node:node /app/dashboard/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
