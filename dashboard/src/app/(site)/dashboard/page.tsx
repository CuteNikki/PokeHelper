import type { Metadata } from 'next';
import Link from 'next/link';

import { logOut } from '@/app/login/actions';
import { AddServers } from '@/components/add-servers';
import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { membersOf } from '@/lib/format';
import { serverPath } from '@/lib/pages';
import { getServerList } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Your servers' };

/** Asks which server to set up. */
export default async function Page() {
  const { user } = await requireSession();
  const { bot, servers, others } = await getServerList();

  return (
    <div className='shell py-10 sm:py-14'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h1 className='font-heading text-3xl leading-tight font-black sm:text-4xl'>Your servers</h1>
          <p className='mt-2 text-muted-foreground'>
            {servers.length > 0 ? 'Pick the one you want to set up.' : `None of the servers you manage has ${bot.name} yet.`}
          </p>
        </div>
        <form action={logOut} className='flex items-center gap-2 text-sm'>
          {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
          <img src={user.avatar} alt='' className='size-7 rounded-full' />
          <span className='max-w-40 truncate'>{user.name}</span>
          <Button variant='outline' size='sm'>
            Log out
          </Button>
        </form>
      </div>

      {servers.length > 0 && (
        <ul className='mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {servers.map((server) => (
            <li key={server.id}>
              <Link
                href={serverPath(server.id)}
                prefetch={false}
                className='flex items-center gap-4 rounded-xl border bg-card p-4 outline-none hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'
              >
                <ServerIcon name={server.name} icon={server.icon} className='size-14 rounded-xl text-lg' />
                <span className='grid min-w-0'>
                  <span className='truncate font-medium'>{server.name}</span>
                  <span className='text-sm text-muted-foreground'>{membersOf(server)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {others.length > 0 && (
        <section className='mt-12'>
          <h2 className='font-heading text-xl font-extrabold'>Add {bot.name} to another server</h2>
          <AddServers servers={others} />
        </section>
      )}
    </div>
  );
}
