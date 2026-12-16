import { createHash } from 'node:crypto';

import type { Access } from 'api/access';
import { asFields, asText } from 'api/content';
import { ApiError } from 'api/error';

interface SettingsPage<Row extends { updatedAt: Date }, Settings> {
  /** What's saved, made with the defaults if there's nothing yet. */
  load: (guildId: string) => Promise<Row>;
  /** The saved settings as the page gets them, always in the same order. */
  settingsOf: (row: Row, access: Access) => Settings;
  /** The settings as the page sends them, with everything in them checked except for whether the server's channels and roles fit. */
  asSettings: (value: unknown, access: Access) => Settings;
  /** Refuses channels and roles that don't fit, besides the ones that were already there. */
  check: (access: Access, settings: Settings, current: Settings) => void;
  /** Saves them, unless they were changed since they were loaded. Whether they were saved. */
  save: (guildId: string, settings: Settings, loadedAt: Date) => Promise<boolean>;
}

/** A page of settings with a row of their own in the database, which are all saved at once. */
export function createSettingsPage<Row extends { updatedAt: Date }, Settings>({ load, settingsOf, asSettings, check, save }: SettingsPage<Row, Settings>) {
  const versionOf = (row: Row, access: Access) =>
    createHash('sha256')
      .update(JSON.stringify(settingsOf(row, access)))
      .digest('hex');

  async function get(access: Access) {
    const row = await load(access.guild.id);
    return { settings: settingsOf(row, access), version: versionOf(row, access) };
  }
  return {
    get,
    async put(access: Access, body: unknown) {
      const input = asFields(body);
      const version = asText(64)(input.version);
      const settings = asSettings(input.settings, access);
      const row = await load(access.guild.id);
      if (versionOf(row, access) !== version) throw new ApiError('outdated');
      check(access, settings, settingsOf(row, access));
      if (!(await save(access.guild.id, settings, row.updatedAt))) throw new ApiError('outdated');
      return get(access);
    },
  };
}
