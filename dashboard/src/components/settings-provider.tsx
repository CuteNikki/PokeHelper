'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { problemOf, type ServerSettings } from '@/lib/message';
import { SAMPLE_SETTINGS } from '@/lib/sample';

interface Draft {
  serverId: string;
  settings: ServerSettings;
}

interface SettingsStore {
  saved: Record<string, ServerSettings>;
  draft: Draft | null;
  /** Why what's changed can't be saved yet. */
  problem: string | null;
  setDraft: (draft: Draft | null) => void;
  save: () => void;
  /** Go to another page, asking first when something isn't saved. */
  navigate: (href: string) => void;
}

const SettingsContext = createContext<SettingsStore | null>(null);

/** The settings of the sample servers and what's being changed, kept in memory until the page is reloaded. */
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [saved, setSaved] = useState(SAMPLE_SETTINGS);
  const [draft, setDraft] = useState<Draft | null>(null);
  // The page to go to stays known while the dialog closes, so its text doesn't change on the way out
  const [leaving, setLeaving] = useState<{ href: string; open: boolean }>({ href: '', open: false });

  // Closing the tab or reloading asks too, which only the browser can do
  useEffect(() => {
    if (!draft) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [draft]);

  const problem = draft && problemOf(draft.settings);

  function save() {
    if (!draft || problem) return;
    setSaved({ ...saved, [draft.serverId]: draft.settings });
    setDraft(null);
  }

  function navigate(href: string) {
    if (draft) setLeaving({ href, open: true });
    else router.push(href);
  }

  function leave() {
    setDraft(null);
    setLeaving({ ...leaving, open: false });
    router.push(leaving.href);
  }

  return (
    <SettingsContext value={{ saved, draft, problem, setDraft, save, navigate }}>
      {children}
      <AlertDialog open={leaving.open} onOpenChange={(open) => setLeaving({ ...leaving, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save your changes?</AlertDialogTitle>
            <AlertDialogDescription>They&apos;re lost if you switch without saving.{problem && ` They can't be saved yet. ${problem}`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay here</AlertDialogCancel>
            <AlertDialogAction variant='outline' onClick={leave}>
              Discard
            </AlertDialogAction>
            <AlertDialogAction
              disabled={problem !== null}
              onClick={() => {
                save();
                leave();
              }}
            >
              Save and switch
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsContext>
  );
}

export function useSettings() {
  const store = useContext(SettingsContext);
  if (!store) throw new Error('useSettings is used outside the SettingsProvider');
  return store;
}
