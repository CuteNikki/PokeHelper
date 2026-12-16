'use client';

import type { ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';

import { RoleName } from '@/components/editor/role-name';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** The value of the option for no role, as a select's options can't have an empty one. */
const NONE = 'none';

interface RoleSelectProps {
  id: string;
  server: ServerAnswer;
  value: string | null;
  className?: string;
  onChange: (roleId: string | null) => void;
}

/** One of the server's roles that can be given, or none. */
export function RoleSelect({ id, server, value, className, onChange }: RoleSelectProps) {
  const t = useTranslations('pickers');
  // One that's already picked stays in the list, even if it can't be given anymore
  const roles = server.roles.filter((role) => role.canGive || role.id === value);
  const shown = value === null ? NONE : (roles.find((role) => role.id === value)?.id ?? '');

  return (
    <Select value={shown} onValueChange={(picked) => onChange(picked === NONE ? null : picked)}>
      <SelectTrigger id={id} className={className}>
        <SelectValue placeholder={t('pickRole')} />
      </SelectTrigger>
      <SelectContent position='popper' align='end' className='max-h-80'>
        <SelectItem value={NONE}>{t('noRole')}</SelectItem>
        {roles.map((role) => (
          <SelectItem key={role.id} value={role.id}>
            <RoleName role={role} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
