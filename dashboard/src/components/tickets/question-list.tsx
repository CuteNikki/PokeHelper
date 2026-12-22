'use client';

import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { IconButton } from '@/components/editor/icon-button';
import { Count } from '@/components/settings/target-list';
import { Sortable, SortableRow } from '@/components/settings/sortable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface QuestionListProps {
  questions: string[];
  max: number;
  maxLength: number;
  onChange: (questions: string[]) => void;
}

/** The questions asked before a ticket opens, sorted by dragging them. */
export function QuestionList({ questions, max, maxLength, onChange }: QuestionListProps) {
  const t = useTranslations('ticketsPage.questions');
  return (
    <div className='grid grid-cols-1 gap-2'>
      {questions.length > 0 && (
        // Questions are only texts, which can be there twice, so it's their place that tells them apart
        <Sortable ids={questions.map((_, index) => String(index))} items={questions} onSort={onChange}>
          <ul className='grid grid-cols-1 gap-2'>
            {questions.map((question, index) => (
              <SortableRow key={index} id={String(index)} moveLabel={t('move', { number: index + 1 })} className='gap-1'>
                <Input
                  value={question}
                  maxLength={maxLength}
                  placeholder={t('placeholder')}
                  autoComplete='off'
                  aria-label={t('label', { number: index + 1 })}
                  aria-invalid={!question.trim()}
                  className='min-w-0 flex-1'
                  onChange={(event) => onChange(questions.map((other, place) => (place === index ? event.target.value : other)))}
                />
                <IconButton icon={X} label={t('remove', { number: index + 1 })} onClick={() => onChange(questions.filter((_, place) => place !== index))} />
              </SortableRow>
            ))}
          </ul>
        </Sortable>
      )}
      <div className='flex items-center gap-2'>
        <Button type='button' variant='outline' size='sm' disabled={questions.length >= max} onClick={() => onChange([...questions, ''])}>
          <Plus />
          {t('add')}
        </Button>
        <Count count={questions.length} max={max} />
      </div>
    </div>
  );
}
