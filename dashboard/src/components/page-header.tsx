'use client';

import { ArrowLeft } from 'lucide-react';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLeaving } from '@/components/unsaved-provider';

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
