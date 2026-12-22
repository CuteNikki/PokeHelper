import { useTranslations } from 'next-intl';

/** The ID of what the page is about, after everything that's the same on all of them. */
export const CONTENT_ID = 'content';

/** The first thing Tab gets to, out of sight until then: a way past the menus, straight to what the page is about. */
export function SkipLink() {
  const t = useTranslations('common');
  return (
    <a
      href={`#${CONTENT_ID}`}
      className='fixed top-2 left-2 z-50 -translate-y-16 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground outline-none focus-visible:translate-y-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'
    >
      {t('skip')}
    </a>
  );
}
