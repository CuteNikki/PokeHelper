'use client';

import type { UsageRank } from 'bot/api';
import { useFormatter } from 'next-intl';

interface RankListProps<T extends UsageRank> {
  ranks: T[];
  /** What to call each, like a command's name or a member's. */
  labelOf: (rank: T) => React.ReactNode;
  empty: string;
}

/** The ones used most, each with a bar as long as its count compared to the first's. */
export function RankList<T extends UsageRank>({ ranks, labelOf, empty }: RankListProps<T>) {
  const format = useFormatter();
  const highest = ranks[0]?.count ?? 0;
  if (ranks.length === 0) return <p className='text-sm text-muted-foreground'>{empty}</p>;
  return (
    <ol className='grid min-w-0 grid-cols-1 gap-3'>
      {ranks.map((rank) => (
        <li key={rank.name} className='grid grid-cols-1 gap-1.5'>
          <div className='flex items-baseline justify-between gap-3 text-sm'>
            <span className='min-w-0 truncate'>{labelOf(rank)}</span>
            <span className='shrink-0 text-muted-foreground tabular-nums'>{format.number(rank.count)}</span>
          </div>
          <div aria-hidden className='h-1.5 overflow-hidden rounded-full bg-muted'>
            <div className='h-full rounded-full bg-primary' style={{ width: `${(rank.count / highest) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
