import type { Names } from '@/lib/discord/markdown';
import type { MessageData } from '@/lib/placeholders';

const byId = <T extends { id: string }, V>(items: T[], value: (item: T) => V) => Object.fromEntries(items.map((item) => [item.id, value(item)]));

/** What a server's mentions stand for, for the editor's message. Custom emojis are found by their ID alone. */
export function namesOf({ server, people: mentioned = [] }: MessageData, locale: string, timeZone: string): Names {
  const people = [...mentioned, server.member, ...(server.owner ? [server.owner] : [])];
  return {
    users: byId(people, ({ name }) => ({ name })),
    channels: byId(server.channels, ({ name }) => name),
    roles: byId(server.roles, ({ name }) => ({ name })),
    commands: {},
    emojis: {},
    locale,
    timeZone,
  };
}
