import { $ } from 'bun';

/**
 * The previews' own database: a throwaway Postgres in Docker on 127.0.0.1:5433, never the bot's. Each side of a before and after
 * gets a database of its own in it, as their migrations can differ. Emptied before each scene.
 */
export const CONTAINER = 'pokehelper-preview-db';
const PORT = 5433;
const PASSWORD = 'preview';

export const databaseUrl = (name: string) => `postgresql://postgres:${PASSWORD}@127.0.0.1:${PORT}/${name}?sslmode=disable`;

/** Start the container if it isn't running, and wait until it takes connections. */
export async function startDatabase(): Promise<void> {
  const running = (await $`docker inspect -f {{.State.Running}} ${CONTAINER}`.nothrow().quiet()).stdout.toString().trim();
  if (running === 'false') await $`docker start ${CONTAINER}`.quiet();
  if (running === '') {
    await $`docker run -d --name ${CONTAINER} -e POSTGRES_PASSWORD=${PASSWORD} -p 127.0.0.1:${PORT}:5432 postgres:18-alpine`.quiet();
  }
  for (let tries = 0; tries < 60; tries++) {
    // Ready for connections over the network, not only the socket it uses while it starts
    if ((await $`docker exec ${CONTAINER} pg_isready -h 127.0.0.1 -U postgres`.nothrow().quiet()).exitCode === 0) return;
    await Bun.sleep(500);
  }
  throw new Error('The preview database did not start');
}

/** Create a database in the container if it's missing, and bring it up to the migrations in the given folder's project. */
export async function prepareDatabase(name: string, cwd: string): Promise<string> {
  const exists = (await $`docker exec ${CONTAINER} psql -U postgres -tAc ${`SELECT 1 FROM pg_database WHERE datname = '${name}'`}`.quiet()).stdout
    .toString()
    .trim();
  if (exists !== '1') await $`docker exec ${CONTAINER} createdb -U postgres ${name}`.quiet();
  const url = databaseUrl(name);
  await $`bunx --bun prisma migrate deploy`
    .cwd(cwd)
    .env({ ...process.env, DATABASE_URL: url })
    .quiet();
  return url;
}

/** Stop and remove the container, with its data. */
export async function removeDatabase(): Promise<void> {
  await $`docker rm -f ${CONTAINER}`.nothrow().quiet();
}
