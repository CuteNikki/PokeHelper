'use client';

import type { TicketTypeSummary } from 'bot/api';
import { Ticket } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { emojiPicture } from '@/components/editor/emoji-picker';
import { ItemLink, ItemList } from '@/components/settings/item-list';
import { Sortable, SortableRow } from '@/components/settings/sortable';

interface TypeListProps {
  types: TicketTypeSummary[];
  max: number;
  pathOf: (typeId: string) => string;
  onSort: (types: TicketTypeSummary[]) => void;
}

/** The ticket types of a panel, sorted by dragging them. Each has its own page. */
export function TypeList({ types, max, pathOf, onSort }: TypeListProps) {
  const t = useTranslations('ticketsPage.types');
  return (
    <Sortable ids={types.map(({ id }) => id)} items={types} onSort={onSort}>
      <ItemList count={types.length} max={max} none={t('none')}>
        {types.map(({ id, name, emoji, mode, staffRoleIds, problem }) => {
          const state = problem ?? (staffRoleIds.length > 0 ? 'ready' : 'noStaff');
          return (
            <SortableRow key={id} id={id} moveLabel={t('move', { name })} className='pl-1.5'>
              <ItemLink
                href={pathOf(id)}
                icon={Ticket}
                picture={emoji ? emojiPicture(emoji) : undefined}
                name={name}
                hint={t(`modes.${mode}`)}
                state={{ tone: problem ? 'bad' : state === 'ready' ? 'good' : 'open', label: t(`states.${state}`) }}
                className='min-w-0 flex-1 pl-2'
              />
            </SortableRow>
          );
        })}
      </ItemList>
    </Sortable>
  );
}
