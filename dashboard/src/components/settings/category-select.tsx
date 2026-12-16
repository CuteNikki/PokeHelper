'use client';

import type { ServerAnswer } from 'bot/api';
import { Folder } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SearchSelect } from '@/components/search-select';

/** The value of the option for no category of its own, which can't be empty, as that's one that was deleted. */
const NONE = 'none';

interface CategorySelectProps {
  id: string;
  server: ServerAnswer;
  value: string | null;
  /** What picking no category does, as an option. */
  none: string;
  /** Categories where the bot is missing a permission it needs there. */
  blocked: string[];
  disabled?: boolean;
  className?: string;
  onChange: (categoryId: string | null) => void;
}

/** One of the server's categories, for channels the bot makes in it. */
export function CategorySelect({ id, server, value, none, blocked, disabled, className, onChange }: CategorySelectProps) {
  const t = useTranslations('pickers');
  return (
    <SearchSelect
      id={id}
      value={value ?? NONE}
      groups={[
        { id: NONE, options: [{ value: NONE, name: none }] },
        {
          id: 'categories',
          options: server.categories.map((category) => {
            const isBlocked = blocked.includes(category.id);
            return {
              value: category.id,
              name: category.name,
              disabled: isBlocked,
              label: (
                <>
                  <Folder />
                  <span className='truncate'>{category.name}</span>
                  {isBlocked && <span className='shrink-0 text-xs'>{t('noAccess')}</span>}
                </>
              ),
            };
          }),
        },
      ]}
      placeholder={t('pickCategory')}
      searchLabel={t('searchCategory')}
      disabled={disabled}
      className={className}
      onChange={(picked) => onChange(picked === NONE ? null : picked)}
    />
  );
}
