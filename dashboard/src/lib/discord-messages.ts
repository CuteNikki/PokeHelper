import 'server-only';

import type { Locale } from '@/i18n/locales';

import views from './discord-messages.json';

/** The bot's real messages as HTML in Discord's layout, made by `bun run site-messages` in the bot's folder. */
export type DiscordViewName = keyof typeof views.en;

export const discordView = (locale: Locale, name: DiscordViewName) => views[locale][name];
