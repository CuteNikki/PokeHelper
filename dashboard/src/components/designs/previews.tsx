import { GuideVideo } from '@/components/docs/guide-video';
import { DiscordView } from '@/components/site/discord-view';
import type { DiscordViewName } from '@/lib/discord-messages';
import type { GuideSlug } from '@/lib/docs';

/** The bot's real message that shows best what a feature does. */
const VIEWS: Partial<Record<GuideSlug, DiscordViewName>> = {
  pokedex: 'pokedex',
  guess: 'guess',
  'friend-codes': 'friend-codes',
  leveling: 'rank',
  birthdays: 'birthday',
  giveaways: 'giveaway',
  starboard: 'starboard',
  suggestions: 'suggestion',
  counting: 'counting-wrong',
  welcome: 'welcome',
  'custom-messages': 'custom-message',
  'role-menus': 'role-menu',
  tickets: 'ticket',
  moderation: 'cases',
  logs: 'log-edit',
  'bot-look': 'bot-look',
  away: 'away',
};

/** Features without a message to show, but with a recorded guide of the dashboard. */
const VIDEOS: GuideSlug[] = ['tags', 'sticky-messages', 'temporary-voice', 'stats-channels', 'reminders'];

/** What a feature looks like: its message in Discord, or setting it up. Null for the few that have neither. */
export function previewOf(slug: GuideSlug, label: string) {
  const view = VIEWS[slug];
  if (view) {
    return (
      <div inert className='min-h-full bg-discord-chat py-2'>
        <DiscordView name={view} label={label} />
      </div>
    );
  }
  return VIDEOS.includes(slug) ? <GuideVideo base={process.env.GUIDES_URL ?? '/guides'} name={slug} label={label} /> : null;
}
