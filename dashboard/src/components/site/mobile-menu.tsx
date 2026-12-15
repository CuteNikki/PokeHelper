'use client';

import { Menu } from 'lucide-react';
import { useState } from 'react';

import { DocsNav } from '@/components/docs/nav';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

/** Everything from the menus at the top, where there's no room for them. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant='ghost' size='icon' aria-label='Menu' className='md:hidden'>
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side='left' aria-describedby={undefined} className='gap-0'>
        <SheetHeader className='border-b'>
          <SheetTitle className='font-heading text-lg font-extrabold'>Guides</SheetTitle>
        </SheetHeader>
        {/* Following a link closes it */}
        <div
          className='overflow-y-auto p-4'
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) setOpen(false);
          }}
        >
          <DocsNav />
        </div>
      </SheetContent>
    </Sheet>
  );
}
