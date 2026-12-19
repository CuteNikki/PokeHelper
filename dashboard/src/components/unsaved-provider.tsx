'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from 'react';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

/** Something changed on the page that isn't saved. */
interface Unsaved {
  /** Why it can't be saved yet. */
  problem: string | null;
  /** Saves it, and says whether that worked. */
  save: () => Promise<boolean>;
}

type Leave = () => void | Promise<void>;

interface UnsavedStore {
  setUnsaved: (unsaved: Unsaved | null) => void;
  /** Go to another page, asking first when something isn't saved. */
  navigate: (href: string) => void;
  /** Handle a click on a link to another page, which still opens in a new tab as usual. Says whether it's followed here. */
  leaveLink: (event: React.MouseEvent) => boolean;
  /** Do something else that leaves the page, asking first too. */
  leave: (run: Leave) => void;
  /** Whether another page is being loaded. */
  isLeaving: boolean;
}

const UnsavedContext = createContext<UnsavedStore | null>(null);

/** Knows whether the page has unsaved changes, and asks before they're lost. */
export function UnsavedProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const router = useRouter();
  const unsaved = useRef<Unsaved | null>(null);
  const next = useRef<Leave>(null);
  const [isLeaving, startLeaving] = useTransition();
  const [isSaving, startSaving] = useTransition();
  // The problem stays known while the dialog closes, so its text doesn't change on the way out
  const [dialog, setDialog] = useState<{ open: boolean; problem: string | null }>({ open: false, problem: null });

  const setUnsaved = useCallback((changes: Unsaved | null) => {
    unsaved.current = changes;
  }, []);

  function leave(run: Leave) {
    if (!unsaved.current) return startLeaving(run);
    next.current = run;
    setDialog({ open: true, problem: unsaved.current.problem });
  }

  const navigate = (href: string) => leave(() => router.push(href));

  function leaveLink(event: React.MouseEvent) {
    const link = (event.target as Element).closest('a');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    event.preventDefault();
    // With its search, like a filter the page opens with
    const address = link.pathname + link.search;
    if (address !== window.location.pathname + window.location.search) navigate(address);
    return true;
  }

  function close() {
    setDialog({ ...dialog, open: false });
  }

  function goOn() {
    unsaved.current = null;
    close();
    if (next.current) startLeaving(next.current);
  }

  function saveAndGoOn() {
    startSaving(async () => {
      if (await unsaved.current?.save()) goOn();
      // What went wrong is said on the page
      else close();
    });
  }

  return (
    <UnsavedContext value={{ setUnsaved, navigate, leaveLink, leave, isLeaving }}>
      {children}
      <AlertDialog open={dialog.open} onOpenChange={(open) => !isSaving && setDialog({ ...dialog, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('dashboard.unsaved.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('dashboard.unsaved.text')} {dialog.problem && t('dashboard.unsaved.problem', { problem: dialog.problem })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>{t('dashboard.unsaved.stay')}</AlertDialogCancel>
            <Button variant='outline' disabled={isSaving} onClick={goOn}>
              {t('common.discard')}
            </Button>
            <Button disabled={isSaving || dialog.problem !== null} onClick={saveAndGoOn}>
              {t('dashboard.unsaved.saveAndGo')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </UnsavedContext>
  );
}

export function useLeaving() {
  const store = useContext(UnsavedContext);
  if (!store) throw new Error('useLeaving is used outside the UnsavedProvider');
  return store;
}

/** Tell that the page has something that isn't saved, or null once it doesn't. */
export function useUnsaved(changes: Unsaved | null) {
  const { setUnsaved } = useLeaving();
  useEffect(() => {
    setUnsaved(changes);
    return () => setUnsaved(null);
  }, [setUnsaved, changes]);

  // Closing the tab or reloading asks too, which only the browser can do
  const hasChanges = changes !== null;
  useEffect(() => {
    if (!hasChanges) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [hasChanges]);
}
