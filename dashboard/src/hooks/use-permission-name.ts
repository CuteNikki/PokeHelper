import { useTranslations } from 'next-intl';

/** A permission as Discord shows it, like Ban Members, for the ones the bot's pages need, or spelled out from its code name for any other. */
export function usePermissionName() {
  const t = useTranslations('permissionNames');
  type Name = Parameters<typeof t>[0];
  return (permission: string) => (t.has(permission as Name) ? t(permission as Name) : permission.replace(/(?<=[a-z])(?=[A-Z])/g, ' '));
}
