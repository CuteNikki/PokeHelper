'use client';

import { ArrowLeft, BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLeaving } from '@/components/unsaved-provider';
import { guideAt, guidePath } from '@/lib/docs';

interface PageHeaderProps {
  title: string;
  /** The page it belongs to, like the list it's from, without a link while the page loads. */
  back?: { href?: string; label: string };
}

/** The top of a server's page, which stays there while scrolling. */
export function PageHeader({ title, back }: PageHeaderProps) {
  return (
    <header className='sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/60 bg-background/75 px-4 backdrop-blur-xl'>
      <SidebarTrigger />
      {back && <BackLink {...back} />}
      <h1 className='min-w-0 truncate font-heading text-lg font-extrabold'>{title}</h1>
      <DocsLink />
    </header>
  );
}

function BackLink({ href, label }: NonNullable<PageHeaderProps['back']>) {
  const { leaveLink } = useLeaving();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant='ghost' size='icon-sm' aria-label={label} asChild>
          <a href={href} onClick={leaveLink}>
            <ArrowLeft />
          </a>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** The guide to what the page is for, in a new tab, so nothing on the page is lost. Phones only have room for its icon. */
function DocsLink() {
  const t = useTranslations();
  const slug = guideAt(usePathname());
  if (!slug) return null;
  const label = t('dashboard.docsFor', { name: t(`guides.${slug}.title`) });
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant='ghost' size='sm' className='ml-auto shrink-0' asChild>
          <a href={guidePath(slug)} target='_blank' rel='noreferrer' aria-label={label}>
            <BookOpen />
            <span className='max-sm:hidden'>{t('site.docs')}</span>
          </a>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
