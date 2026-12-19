'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { ServerIcon } from '@/components/server-icon';
import { onReturn } from '@/lib/on-return';
import type { OtherServer } from '@/lib/servers';

/** The servers the bot can be added to. Coming back after it was shows the server with the others. */
export function AddServers({ servers }: { servers: OtherServer[] }) {
  const router = useRouter();
  return (
    <ul className='mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
      {servers.map((server) => (
        <li key={server.id}>
          <a
            href={server.invite}
            target='_blank'
            rel='noreferrer'
            className='flex lift items-center gap-4 rounded-2xl border border-dashed bg-background p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
            onClick={() => onReturn(() => router.refresh())}
          >
            <ServerIcon name={server.name} icon={server.icon} className='rounded-lg' />
            <span className='min-w-0 flex-1 truncate'>{server.name}</span>
            <Plus className='size-4 text-muted-foreground' />
          </a>
        </li>
      ))}
    </ul>
  );
}
