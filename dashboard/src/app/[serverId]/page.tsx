import { redirect } from 'next/navigation';

export default async function Page({ params }: PageProps<'/[serverId]'>) {
  redirect(`/${(await params).serverId}/welcome`);
}
