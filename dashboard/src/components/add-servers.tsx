'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { onReturn } from '@/lib/on-return';
import type { OtherServer } from '@/lib/servers';

/** The servers the bot can be added to. Once it was, coming back opens the server. */
export function AddServers({ servers }: { servers: OtherServer[] }) {
  const router = useRouter();
  return (
    <ul className='grid w-full gap-2'>
      {servers.map((server) => (
        <li key={server.id}>
          <Button asChild variant='outline' className='h-12 w-full justify-start gap-3'>
            <a href={server.invite} target='_blank' rel='noreferrer' onClick={() => onReturn(() => router.refresh())}>
              <ServerIcon name={server.name} icon={server.icon} />
              <span className='truncate'>{server.name}</span>
              <Plus className='ml-auto' />
            </a>
          </Button>
        </li>
      ))}
    </ul>
  );
}
