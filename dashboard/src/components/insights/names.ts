import { useTranslations } from 'next-intl';

/** A slash command with its slash. Context menus, like `Giveaway`, are named like Discord shows them, with capitals, and have none. */
export const commandLabel = (name: string) => (name === name.toLowerCase() ? `/${name}` : name);

/** A feature's name, from what its buttons, menus and popups are counted by, or the name as it is for one the page doesn't know. */
export function useFeatureName() {
  const t = useTranslations('insights.features');
  type Feature = Parameters<typeof t>[0];
  return (name: string) => (t.has(name as Feature) ? t(name as Feature) : name);
}
