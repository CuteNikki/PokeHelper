import { useTranslations } from 'next-intl';

import { Section } from '@/components/settings/section';

interface PreviewColumnsProps {
  /** The first settings, which are over the preview on narrow screens. */
  settings: React.ReactNode;
  hint: string;
  preview: React.ReactNode;
  /** The rest of the settings. */
  children: React.ReactNode;
}

/** Settings of a message beside how Discord shows it, also while they load. */
export function PreviewColumns({ settings, hint, preview, children }: PreviewColumnsProps) {
  const t = useTranslations('editor.preview');
  return (
    // One grid for all of it, so the edges line up: the settings on the left, the preview on the right from the top, where it stays in sight
    // while the settings scroll. On narrow screens it's after the first settings. A preview taller than both rows makes the second row
    // taller, not the first, which would push the rest down
    <div className='grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_31rem] xl:grid-rows-[auto_1fr]'>
      {settings}
      <Section title={t('title')} hint={hint} className='xl:sticky xl:top-18 xl:col-start-2 xl:row-span-2 xl:row-start-1'>
        {preview}
      </Section>
      {children}
    </div>
  );
}

/** How wide a page with a preview is. */
export const PREVIEW_PAGE = 'mx-auto w-full max-w-3xl flex-1 p-4 md:py-8 xl:max-w-6xl';
