import type { AlertPlatform } from 'bot/api';
import { AtSign, type LucideIcon, MonitorPlay, Music, Podcast, Rss, SquarePlay } from 'lucide-react';

/** Each platform's icon, as there are no brand icons. */
export const PLATFORM_ICONS: Record<AlertPlatform, LucideIcon> = {
  youtube: SquarePlay,
  twitch: MonitorPlay,
  bluesky: AtSign,
  rss: Rss,
  music: Music,
  podcast: Podcast,
};

/** The platforms with streams, which have a message for when one starts. */
export const hasStreams = (platform: AlertPlatform) => platform === 'youtube' || platform === 'twitch';
