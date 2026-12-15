import { useTranslations } from 'next-intl';
import { cn } from 'cn';

import { Button } from '@/components/ui/button';

interface SaveBarProps {
  isOpen: boolean;
  /** Why it can't be saved yet. */
  problem: string | null;
  isSaving: boolean;
  onDiscard: () => void;
  onSave: () => void;
}

/** Slides up once something changed. Its room is always kept, so nothing on the page moves when it comes and goes. */
export function SaveBar({ isOpen, problem, isSaving, onDiscard, onSave }: SaveBarProps) {
  const t = useTranslations();
  return (
    <div className='pointer-events-none sticky bottom-0 z-20 overflow-clip p-4'>
      <div
        inert={!isOpen}
        className={cn(
          'mx-auto flex w-full max-w-3xl flex-wrap items-center gap-2 rounded-xl border bg-popover p-2 pl-4 shadow-lg transition-[translate,opacity] duration-200 motion-reduce:transition-none',
          isOpen ? 'pointer-events-auto' : 'translate-y-full opacity-0',
        )}
      >
        {/* Where the text and the buttons don't fit side by side, like German on a phone, the buttons go under it together */}
        <p role='status' className={cn('min-w-40 flex-1 text-sm', problem && 'text-destructive')}>
          {problem ?? t('dashboard.unsaved.bar')}
        </p>
        <div className='ml-auto flex gap-2'>
          <Button variant='ghost' disabled={isSaving} onClick={onDiscard}>
            {t('common.discard')}
          </Button>
          <Button disabled={isSaving || problem !== null} onClick={onSave}>
            {t('common.save')}
          </Button>
        </div>
      </div>
    </div>
  );
}
