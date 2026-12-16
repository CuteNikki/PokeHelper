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
  className?: string;
  onChange: (roleId: string | null) => void;
}

/** One of the server's roles, which can be given unless asked otherwise, or none. */
export function RoleSelect({ id, server, value, givable = true, className, onChange }: RoleSelectProps) {
  const t = useTranslations('pickers');
  // One that's already picked stays in the list, even if it can't be given anymore
  const roles = server.roles.filter((role) => !givable || role.canGive || role.id === value);

  return (
    <SearchSelect
      id={id}
      value={value ?? NONE}
      groups={[
        { id: NONE, options: [{ value: NONE, name: t('noRole') }] },
        { id: 'roles', options: roles.map((role) => ({ value: role.id, name: role.name, label: <RoleName role={role} /> })) },
      ]}
      placeholder={t('pickRole')}
      searchLabel={t('searchRole')}
      className={className}
      onChange={(picked) => onChange(picked === NONE ? null : picked)}
    />
  );
}
