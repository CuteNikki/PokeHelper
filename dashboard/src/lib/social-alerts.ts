import type { AlertPlatform } from 'bot/api';
import { AtSign, type LucideIcon, MonitorPlay, Music, Podcast, Rss, SquarePlay, Tv } from 'lucide-react';

/** Each platform's icon, as there are no brand icons. */
export const PLATFORM_ICONS: Record<AlertPlatform, LucideIcon> = {
  youtube: SquarePlay,
  twitch: MonitorPlay,
  kick: Tv,
  bluesky: AtSign,
  rss: Rss,
  music: Music,
  podcast: Podcast,
};

/** The platforms with videos and streams, which have a message for when one starts. Kick only has streams, so its one message is for them. */
export const hasStreams = (platform: AlertPlatform) => platform === 'youtube' || platform === 'twitch';
