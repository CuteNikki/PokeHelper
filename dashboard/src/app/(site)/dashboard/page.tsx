import type { Metadata } from 'next';
import Link from 'next/link';

import { AddServers } from '@/components/add-servers';
import { Landscape } from '@/components/scene/landscape';
import { ServerIcon } from '@/components/server-icon';
import { membersOf } from '@/lib/format';
import { order } from '@/lib/order';
import { serverPath } from '@/lib/pages';
import { getServerList } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Your servers' };

/** Asks which server to set up. */
export default async function Page() {
  await requireSession();
  const { bot, servers, others } = await getServerList();

  return (
    <div className='relative isolate'>
      <div className='absolute inset-x-0 -top-14 -z-10 h-112'>
        <Landscape />
      </div>
      <div className='shell py-14 sm:py-20'>
        <div className='reveal-load'>
          <h1 className='font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>Your servers</h1>
          <p className='mt-2 text-lg text-foreground/75'>
            {servers.length > 0 ? 'Pick the one you want to set up.' : `None of the servers you manage has ${bot.name} yet.`}
          </p>
        </div>

        {servers.length > 0 && (
          <ul className='mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
            {servers.map((server, index) => (
              <li key={server.id} className='reveal-load' style={order(index + 1)}>
                <Link
                  href={serverPath(server.id)}
                  prefetch={false}
                  className='flex lift items-center gap-4 rounded-2xl border bg-card p-5 shadow-lg shadow-primary/5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:shadow-black/20'
                >
                  <ServerIcon name={server.name} icon={server.icon} className='size-14 rounded-xl text-lg' />
                  <span className='grid min-w-0'>
                    <span className='truncate font-heading text-lg font-extrabold'>{server.name}</span>
                    <span className='text-sm text-muted-foreground'>{membersOf(server)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {others.length > 0 && (
          <section className='mt-16 reveal-load' style={order(servers.length + 1)}>
            <h2 className='font-heading text-2xl font-extrabold'>Add {bot.name} to another server</h2>
            <AddServers servers={others} />
          </section>
        )}
      </div>
    </div>
  );
}
