import { Entrance } from '@/components/leaderboard/entrance';

/** Around all leaderboards, so it stays while going from one to another. */
export default function Layout({ children }: LayoutProps<'/leaderboard'>) {
  return <Entrance>{children}</Entrance>;
}
