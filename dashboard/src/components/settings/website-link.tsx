'use client';

import { Copy, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Setting } from '@/components/settings/section';
import { Button } from '@/components/ui/button';

/** The row for something's page on the website. */
export function WebsiteLinkSetting({ children }: { children: React.ReactNode }) {
  const t = useTranslations('websiteLink');
  return (
    <Setting label={t('label')} hint={t('hint')} wide>
      {children}
    </Setting>
  );
}

/** Opens a page of the website or copies its address. The buttons stay in their place while there's no page yet. */
export function WebsiteLink({ path, isThere }: { path: string; isThere: boolean }) {
  const t = useTranslations('websiteLink');
  const copy = () =>
    navigator.clipboard.writeText(new URL(path, window.location.origin).href).then(
      () => toast.success(t('copied')),
      () => toast.error(t('notCopied')),
    );
  return (
    <div className='grid grid-cols-2 gap-2 @md/field-group:w-52'>
      <Button variant='outline' disabled={!isThere} onClick={() => window.open(path, '_blank', 'noopener')}>
        <ExternalLink />
        {t('open')}
      </Button>
      <Button variant='outline' disabled={!isThere} onClick={copy}>
        <Copy />
        {t('copy')}
      </Button>
    </div>
  );
}
