'use client';

import type { ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';

import { RoleName } from '@/components/editor/role-name';
import { SearchSelect } from '@/components/search-select';

/** The value of the option for no role, which can't be empty, as that's one that was deleted. */
const NONE = 'none';

interface RoleSelectProps {
  id: string;
  server: ServerAnswer;
  value: string | null;
  /** Whether only roles that can be given are offered, or all of them, like for one that's only mentioned. */
  givable?: boolean;
  /** The roles that are offered instead, for something else than giving them. */
  roles?: ServerAnswer['roles'];
  /** What having none is called, if it isn't no role, or null when one has to be picked. */
  none?: string | null;
  className?: string;
  onChange: (roleId: string | null) => void;
}

/** One of the server's roles, which can be given unless asked otherwise, or none. */
export function RoleSelect({ id, server, value, givable = true, roles: offered, none, className, onChange }: RoleSelectProps) {
  const t = useTranslations('pickers');
  // One that's already picked stays in the list, even if it can't be given anymore
  const roles = offered ?? server.roles.filter((role) => !givable || role.canGive || role.id === value);

  return (
    <SearchSelect
      id={id}
      value={value ?? NONE}
      groups={[
        ...(none === null ? [] : [{ id: NONE, options: [{ value: NONE, name: none ?? t('noRole') }] }]),
        { id: 'roles', options: roles.map((role) => ({ value: role.id, name: role.name, label: <RoleName role={role} /> })) },
      ]}
      placeholder={t('pickRole')}
      searchLabel={t('searchRole')}
      className={className}
      onChange={(picked) => onChange(picked === NONE ? null : picked)}
    />
  );
}
