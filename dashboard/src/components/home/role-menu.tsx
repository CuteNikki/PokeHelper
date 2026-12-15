'use client';

import { cn } from 'cn';
import { Drama } from 'lucide-react';
import { useState } from 'react';

import { Box, BoxTitle, DiscordMessage, DiscordWindow } from '@/components/home/discord';
import { useSteps } from '@/components/motion';

const ROLES = [
  { name: 'Scarlet', emoji: '🔴', color: '#e0525e' },
  { name: 'Violet', emoji: '🟣', color: '#9163d6' },
  { name: 'Shiny hunter', emoji: '✨', color: '#d9a400' },
  { name: 'Raids', emoji: '⚔️', color: '#3f9d6b' },
  { name: 'Trading', emoji: '🔁', color: '#3f86d9' },
];

/** The roles someone has at each step, as long as nobody clicks one. */
const SHOW = [[], ['Scarlet'], ['Scarlet', 'Shiny hunter'], ['Scarlet', 'Shiny hunter', 'Trading']];
const DURATIONS = [1500, 1500, 1500, 4000];

/** A role menu that works: its buttons give roles and take them again. It clicks itself until someone does. */
export function RoleMenu() {
  const [picked, setPicked] = useState<string[]>();
  const { ref, step } = useSteps<HTMLDivElement>(DURATIONS, picked !== undefined);
  const roles = picked ?? SHOW[step];

  const toggle = (name: string) => setPicked(roles.includes(name) ? roles.filter((role) => role !== name) : [...roles, name]);

  return (
    <div ref={ref}>
      <DiscordWindow channel='roles' className='shadow-xl shadow-primary/10 dark:shadow-black/40'>
        <div className='p-4'>
          <DiscordMessage from='bot'>
            <Box>
              <BoxTitle>
                <Drama className='mr-1.5 inline size-5 align-text-bottom' />
                Pick your roles
              </BoxTitle>
              <p className='mt-1'>Click a button to get its role, and click it again to remove it.</p>
              <div className='mt-3 flex flex-wrap gap-2'>
                {ROLES.map(({ name, emoji }) => (
                  <button
                    key={name}
                    type='button'
                    aria-pressed={roles.includes(name)}
                    onClick={() => toggle(name)}
                    className='h-8 rounded-lg bg-discord-grey px-3 text-sm font-medium text-discord-heading transition outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 aria-pressed:bg-discord-blurple aria-pressed:text-white'
                  >
                    {emoji} {name}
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
            <ul aria-label="Mira's roles" className='mt-1.5 flex h-14 flex-wrap content-start gap-1.5 sm:h-6'>
              {ROLES.map(({ name, color }) => (
                <li
                  key={name}
                  className={cn(
                    'flex h-6 animate-fade items-center gap-1.5 rounded-md bg-discord-grey/60 px-2 text-xs font-medium',
                    !roles.includes(name) && 'hidden',
                  )}
                >
                  <span className='size-2.5 rounded-full' style={{ backgroundColor: color }} />
                  {name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </DiscordWindow>
    </div>
  );
}
