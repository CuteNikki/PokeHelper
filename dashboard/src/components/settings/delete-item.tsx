'use client';

import { cn } from 'cn';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { ActionResult } from '@/lib/action';

interface DeleteItemProps {
  id: string;
  texts: { button: string; title: string; hint: string; confirm: string; cancel: string; done: string };
  /** The page that lists what's left. */
  listPath: string;
  onDelete: () => Promise<ActionResult<null>>;
  /** Another way to delete it, which leaves something of it behind. */
  other?: { confirm: string; done: string; onDelete: () => Promise<ActionResult<null>> };
}

/** Deletes what the page is about, after asking, and goes back to the list. */
export function DeleteItem({ id, texts, listPath, onDelete, other }: DeleteItemProps) {
  const t = useTranslations('errors');
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, startDeleting] = useTransition();

  function remove(run: DeleteItemProps['onDelete'], done: string) {
    startDeleting(async () => {
      const result = await run().catch(() => ({ error: 'unavailable' }) as const);
      // One that's already gone is what was asked for
      if ('error' in result && result.error !== 'gone') {
        setIsOpen(false);
        toast.error(t(result.error));
        return;
      }
      toast.success(done);
      // Without asking about unsaved changes, which are gone with it
      router.replace(listPath);
    });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !isDeleting && setIsOpen(open)}>
      <AlertDialogTrigger asChild>
        <Button id={id} variant='destructive'>
          <Trash2 />
          {texts.button}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className='min-w-0 wrap-anywhere'>{texts.title}</AlertDialogTitle>
          <AlertDialogDescription>{texts.hint}</AlertDialogDescription>
        </AlertDialogHeader>
        {/* Three buttons don't fit beside each other */}
        <AlertDialogFooter className={cn(other && 'sm:flex-col-reverse')}>
          <AlertDialogCancel disabled={isDeleting}>{texts.cancel}</AlertDialogCancel>
          {other && (
            <Button variant='outline' disabled={isDeleting} onClick={() => remove(other.onDelete, other.done)}>
              {other.confirm}
            </Button>
          )}
          <Button variant='destructive' disabled={isDeleting} onClick={() => remove(onDelete, texts.done)}>
            {texts.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
