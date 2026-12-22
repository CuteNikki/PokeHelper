'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { pageNumbers } from '@/lib/pagination';

interface PageNumbersProps {
  /** Counted from 1. */
  page: number;
  pages: number;
  disabled: boolean;
  onPick: (page: number) => void;
}

/** The buttons under a list that's shown a page at a time. */
export function PageNumbers({ page, pages, disabled, onPick }: PageNumbersProps) {
  const t = useTranslations('common.pagination');
  return (
    <nav aria-label={t('pages')} className='flex items-center gap-1'>
      <Button variant='ghost' size='icon-sm' aria-label={t('previous')} disabled={disabled || page <= 1} onClick={() => onPick(page - 1)}>
        <ChevronLeft />
      </Button>
      {pageNumbers(page, pages).map((number, index) =>
        number === null ? (
          <span key={`gap-${index}`} aria-hidden className='w-6 text-center text-sm text-muted-foreground'>
            …
          </span>
        ) : (
          <Button
            key={number}
            variant={number === page ? 'secondary' : 'ghost'}
            size='icon-sm'
            aria-current={number === page ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onPick(number)}
            className='tabular-nums'
          >
            {number}
          </Button>
        ),
      )}
      <Button variant='ghost' size='icon-sm' aria-label={t('next')} disabled={disabled || page >= pages} onClick={() => onPick(page + 1)}>
        <ChevronRight />
      </Button>
    </nav>
  );
}
