import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { logOut } from '@/app/login/actions';
import { AddServers } from '@/components/add-servers';
import { Center } from '@/components/center';
import { Button } from '@/components/ui/button';
import { LAST_SERVER_COOKIE } from '@/lib/cookies';
import { getServerList } from '@/lib/servers';

/** Goes to the server that was looked at last. Only someone without any server stays here. */
export default async function Page() {
  const { bot, servers, others } = await getServerList();
  const last = (await cookies()).get(LAST_SERVER_COOKIE)?.value;
  const server = servers.find((entry) => entry.id === last) ?? servers[0];
  if (server) redirect(`/${server.id}/welcome`);

  return (
    <Center title={others.length > 0 ? `Add ${bot.name} to a server` : 'No servers yet'}>
      <p className='text-sm text-muted-foreground'>
        {others.length > 0 ? "None of the servers you manage has it yet. Come back here once it's added." : "You don't manage any servers with this account."}
      </p>
      <AddServers servers={others} />
      <form action={logOut}>
        <Button variant='ghost'>Use another account</Button>
      </form>
    </Center>
  );
}
