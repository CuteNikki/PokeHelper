'use client';

import type { AdminPerson } from 'bot/api';
import { useTranslations } from 'next-intl';

/** A name with a picture and what's under it, like someone's username and ID. */
export function Named({ picture, name, details }: { picture: React.ReactNode; name: string; details: string }) {
  return (
    <span className='flex min-w-0 items-center gap-2 text-sm'>
      {picture}
      <span className='grid min-w-0'>
        <span className='truncate font-medium'>{name}</span>
        <span className='text-xs wrap-anywhere text-muted-foreground'>{details}</span>
      </span>
    </span>
  );
}

/** Someone with their picture, name and ID, or their ID alone for those Discord doesn't know anymore. */
export function Person({ people, userId }: { people: AdminPerson[]; userId: string }) {
  const t = useTranslations('admin');
  const person = people.find((entry) => entry.id === userId);
  return (
    <Named
      picture={
        person ? (
          // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
          <img src={person.avatar} alt='' className='size-6 shrink-0 rounded-full' />
        ) : (
          <span className='size-6 shrink-0 rounded-full bg-muted' />
        )
      }
      name={person?.name ?? userId}
      details={person ? `@${person.username} · ${userId}` : t('unknownUser')}
    />
  );
}
