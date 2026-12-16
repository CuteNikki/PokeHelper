'use client';

import type { ServerAnswer } from 'bot/api';
import { Folder } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SearchSelect } from '@/components/search-select';

/** The value of the option for the panel's category, which can't be empty, as that's one that was deleted. */
const PANEL = 'panel';

interface CategorySelectProps {
  id: string;
  server: ServerAnswer;
  value: string | null;
  /** Categories the bot can't make ticket channels in. */
  blocked: string[];
  disabled?: boolean;
  className?: string;
  onChange: (categoryId: string | null) => void;
}

/** The category tickets open in, or the same as the panel's. */
export function CategorySelect({ id, server, value, blocked, disabled, className, onChange }: CategorySelectProps) {
  const t = useTranslations();
  const tCategory = useTranslations('ticketsPage.settings.categoryId');
  return (
    <SearchSelect
      id={id}
      value={value ?? PANEL}
      groups={[
        { id: PANEL, options: [{ value: PANEL, name: tCategory('panel') }] },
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
                  {isBlocked && <span className='shrink-0 text-xs'>{t('pickers.noAccess')}</span>}
                </>
              ),
            };
          }),
        },
      ]}
      placeholder={tCategory('pick')}
      searchLabel={tCategory('search')}
      disabled={disabled}
      className={className}
      onChange={(picked) => onChange(picked === PANEL ? null : picked)}
    />
  );
}
