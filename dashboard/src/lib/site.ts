import { Activity, MessageCircleQuestionMark, Newspaper, Trophy } from 'lucide-react';

/** Links of the site that more than one part has. */
export const LINKS = {
  github: 'https://github.com/CuteNikki/PokeHelper',
  imprint: '/imprint',
  privacy: '/privacy',
  terms: '/terms',
};

/** The site's pages besides the guides, in the menus next to them. Their texts are under pages in the messages. */
export const MORE_PAGES = [
  { page: 'leaderboard', href: '/leaderboard', icon: Trophy },
  { page: 'faq', href: '/faq', icon: MessageCircleQuestionMark },
  { page: 'changelog', href: '/changelog', icon: Newspaper },
  { page: 'status', href: '/status', icon: Activity },
] as const;
