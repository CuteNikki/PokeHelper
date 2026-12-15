'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Drama } from 'lucide-react';
import { useState } from 'react';

import { Box, BoxTitle, DiscordMessage, DiscordWindow } from '@/components/home/discord';
import { useSteps } from '@/components/motion';

const ROLES = [
  { role: 'scarlet', emoji: '🔴', color: '#e0525e' },
  { role: 'violet', emoji: '🟣', color: '#9163d6' },
  { role: 'shiny', emoji: '✨', color: '#d9a400' },
  { role: 'raids', emoji: '⚔️', color: '#3f9d6b' },
  { role: 'trading', emoji: '🔁', color: '#3f86d9' },
] as const;
type Role = (typeof ROLES)[number]['role'];

/** The roles someone has at each step, as long as nobody clicks one. */
const SHOW: Role[][] = [[], ['scarlet'], ['scarlet', 'shiny'], ['scarlet', 'shiny', 'trading']];
const DURATIONS = [1500, 1500, 1500, 4000];

/** A role menu that works: its buttons give roles and take them again. It clicks itself until someone does. */
export function RoleMenu() {
  const t = useTranslations('demos.roles');
  const [picked, setPicked] = useState<Role[]>();
  const { ref, step } = useSteps<HTMLDivElement>(DURATIONS, picked !== undefined);
  const roles = picked ?? SHOW[step];

  const toggle = (role: Role) => setPicked(roles.includes(role) ? roles.filter((other) => other !== role) : [...roles, role]);

  return (
    <div ref={ref}>
      <DiscordWindow channel={t('channel')} className='shadow-xl shadow-primary/10 dark:shadow-black/40'>
        <div className='p-4'>
          <DiscordMessage from='bot'>
            <Box>
              <BoxTitle>
                <Drama className='mr-1.5 inline size-5 align-text-bottom' />
                {t('title')}
              </BoxTitle>
              <p className='mt-1'>{t('text')}</p>
              <div className='mt-3 flex flex-wrap gap-2'>
                {ROLES.map(({ role, emoji }) => (
                  <button
                    key={role}
                    type='button'
                    aria-pressed={roles.includes(role)}
                    onClick={() => toggle(role)}
                    className='h-8 rounded-lg bg-discord-grey px-3 text-sm font-medium text-discord-heading transition outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 aria-pressed:bg-discord-blurple aria-pressed:text-white'
                  >
                    {emoji} {t(role)}
                  </button>
                ))}
              </div>
            </Box>
          </DiscordMessage>
        </div>
        <div className='flex items-start gap-3 border-t border-discord-border p-4'>
          {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
          <img src='/pictures/mira.webp' alt='' className='size-10 rounded-full bg-discord-grey' />
          <div className='min-w-0'>
            <p className='leading-tight font-medium text-discord-heading'>Mira</p>
            <ul aria-label={t('of')} className='mt-1.5 flex h-14 flex-wrap content-start gap-1.5 sm:h-6'>
              {ROLES.map(({ role, color }) => (
                <li
                  key={role}
                  className={cn(
                    'flex h-6 animate-fade items-center gap-1.5 rounded-md bg-discord-grey/60 px-2 text-xs font-medium',
                    !roles.includes(role) && 'hidden',
                  )}
                >
                  <span className='size-2.5 rounded-full' style={{ backgroundColor: color }} />
                  {t(role)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </DiscordWindow>
    </div>
  );
}
