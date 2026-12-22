'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { useState } from 'react';

import { Line, Log } from '@/components/designs/playground/log';
import { useTrainer } from '@/components/designs/playground/trainer';
import { Box, BoxTitle } from '@/components/home/discord';

/** The roles of the bot's own example menu, in their colors. */
const ROLES = [
  { key: 'scarlet', emoji: '🔴', color: '#e0525e' },
  { key: 'violet', emoji: '🟣', color: '#9163d6' },
  { key: 'shiny', emoji: '✨', color: '#d9a400' },
  { key: 'raids', emoji: '⚔️', color: '#3f9d6b' },
  { key: 'trading', emoji: '🔄', color: '#3f86d9' },
] as const;
type Role = (typeof ROLES)[number];

/** A mention of a role, in its color. */
function RoleMention({ role: { key, color } }: { role: Role }) {
  const t = useTranslations('designs.playground.roles.names');
  return (
    <span className='rounded-sm bg-(--role)/15 px-0.5 font-medium text-discord-heading' style={{ '--role': color } as React.CSSProperties}>
      <span aria-hidden className='mr-1 inline-block size-2.5 rounded-full bg-(--role)' />
      {t(key)}
    </span>
  );
}

/** A role menu to pick from, which colors the name of whoever plays. */
export function RolesRoom() {
  const t = useTranslations('designs.playground.roles');
  const { play, setColor } = useTrainer();
  const [picked, setPicked] = useState<Role[]>([]);
  const [last, setLast] = useState<{ role: Role; isOn: boolean; at: number }>();

  const toggle = (role: Role) => {
    const isOn = !picked.includes(role);
    const next = isOn ? [...picked, role] : picked.filter((other) => other !== role);
    setPicked(next);
    setLast({ role, isOn, at: (last?.at ?? 0) + 1 });
    setColor(next.at(-1)?.color);
    if (isOn) play('roles');
  };

  return (
    <Log label={t('log')} count={last?.at ?? 0}>
      <Line from='bot'>
        <Box className='max-w-md'>
          <BoxTitle>{t('title')}</BoxTitle>
          <p className='mt-1 text-sm'>{t('text')}</p>
          {/* Not a list, as those get bullets in Discord's messages */}
          <div className='mt-3 flex flex-wrap gap-2'>
            {ROLES.map((role) => (
              <button
                key={role.key}
                type='button'
                aria-pressed={picked.includes(role)}
                onClick={() => toggle(role)}
                className={cn(
                  'flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  picked.includes(role)
                    ? 'border-discord-blurple bg-discord-blurple text-white'
                    : 'border-discord-border bg-discord-chat hover:bg-discord-code',
                )}
              >
                <span aria-hidden>{role.emoji}</span>
                {t(`names.${role.key}`)}
              </button>
            ))}
          </div>
        </Box>
      </Line>
      {last && (
        <Line key={last.at} from='bot' isNew>
          <Box bar='border-l-[#57f287]' className='w-fit text-sm'>
            {t.rich(last.isOn ? 'got' : 'lost', { role: () => <RoleMention role={last.role} /> })}
          </Box>
        </Line>
      )}
      {picked.length > 0 && <Line from='you'>{t('look')}</Line>}
    </Log>
  );
}
