'use client';

import { Palette } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { startTransition } from 'react';

import { setDesign } from '@/components/designs/actions';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { type Design, DESIGNS } from '@/lib/designs';

/** Switches between the website's designs on any page, to compare them. Only for choosing one, not for visitors. */
export function DesignSwitcher({ design }: { design: Design }) {
  const t = useTranslations('designs.switcher');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* At the edge, where no page has anything to press */}
        <Button
          variant='outline'
          size='icon-lg'
          aria-label={t(`${design}.name`)}
          className='fixed top-1/2 right-0 z-50 rounded-r-none border-r-0 bg-popover text-popover-foreground shadow-lg dark:bg-popover'
        >
          <Palette />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side='left' align='center' className='w-72'>
        <DropdownMenuRadioGroup value={design} onValueChange={(value) => startTransition(() => setDesign(value as Design))}>
          {DESIGNS.map((name) => (
            <DropdownMenuRadioItem key={name} value={name}>
              <span className='grid'>
                <span className='font-medium'>{t(`${name}.name`)}</span>
                <span className='text-xs text-pretty text-muted-foreground'>{t(`${name}.about`)}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
