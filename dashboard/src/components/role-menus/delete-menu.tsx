'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteRoleMenu } from '@/app/dashboard/[serverId]/role-menus/actions';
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
import { serverPath } from '@/lib/pages';

interface DeleteMenuProps {
  id: string;
  serverId: string;
  menuId: string;
  name: string;
  /** What happens with its message. */
  hint: string;
}

/** Deletes a menu, after asking. */
export function DeleteMenu({ id, serverId, menuId, name, hint }: DeleteMenuProps) {
  const t = useTranslations();
  const tDelete = useTranslations('roleMenusPage.delete');
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, startDeleting] = useTransition();

  function remove() {
    startDeleting(async () => {
      const result = await deleteRoleMenu(serverId, menuId).catch(() => ({ error: 'unavailable' }) as const);
      // One that's already gone is what was asked for
      if ('error' in result && result.error !== 'gone') {
        setIsOpen(false);
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(tDelete('done'));
      // Without asking about unsaved changes, which are gone with it
      router.replace(serverPath(serverId, 'role-menus'));
    });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !isDeleting && setIsOpen(open)}>
      <AlertDialogTrigger asChild>
        <Button id={id} variant='destructive'>
          <Trash2 />
          {tDelete('button')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className='min-w-0 wrap-anywhere'>{tDelete('title', { name })}</AlertDialogTitle>
          <AlertDialogDescription>{hint}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>{t('roleMenusPage.cancel')}</AlertDialogCancel>
          <Button variant='destructive' disabled={isDeleting} onClick={remove}>
            {tDelete('confirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
