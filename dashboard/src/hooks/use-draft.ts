'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { useUnsaved } from '@/components/unsaved-provider';
import type { ActionResult } from '@/lib/action';

interface DraftOptions<Answer, Settings> {
  /** What the bot answered when the page was loaded. */
  loaded: Answer;
  settingsOf: (answer: Answer) => Settings;
  /** Why settings can't be saved yet, in words, or null if they can. */
  problemOf: (settings: Settings, answer: Answer) => string | null;
  /** Send settings to the bot, with the answer they're based on. */
  save: (settings: Settings, answer: Answer) => Promise<ActionResult<Answer>>;
}

/** A page's settings while they're changed: what the bot has, what's on the page, and the bar that saves it. */
export function useDraft<Answer, Settings>({ loaded, settingsOf, problemOf, save: send }: DraftOptions<Answer, Settings>) {
  const t = useTranslations();
  // What the bot has, which is what it answered last, and what's changed on the page. Together, so a change that comes later, like an upload
  // that's done, is always made to the newest of both
  const [{ answer, draft }, setState] = useState<{ answer: Answer; draft: Settings | null }>({ answer: loaded, draft: null });
  const setAnswer = (next: Answer) => setState((current) => ({ ...current, answer: next }));
  const [isSaving, startSaving] = useTransition();
  const saved = settingsOf(answer);
  const problem = draft && problemOf(draft, answer);

  /** Change the newest settings, as an undo in a text can come later than other changes. */
  function change(update: (settings: Settings) => Settings) {
    setState((current) => {
      const before = settingsOf(current.answer);
      const next = update(current.draft ?? before);
      // Changed back to how it was saved, there's nothing to save
      return { ...current, draft: JSON.stringify(next) === JSON.stringify(before) ? null : next };
    });
  }

  /** @param isQuiet Whether something else says that it's done. */
  async function save(isQuiet = false) {
    if (!draft) return true;
    const result = await send(draft, answer).catch(() => ({ error: 'unavailable' }) as const);
    if ('error' in result) {
      toast.error(t(`errors.${result.error}`));
      return false;
    }
    // What was changed while it was saving isn't saved yet
    setState((current) => ({ answer: result.answer, draft: current.draft === draft ? null : current.draft }));
    if (!isQuiet) toast.success(t('dashboard.unsaved.saved'));
    return true;
  }

  useUnsaved(draft && { problem, save });

  return {
    answer,
    /** For what's done right away instead of with the bar, which answers with the newest settings too. */
    setAnswer,
    settings: draft ?? saved,
    change,
    /** Saves what's changed, for what needs it saved first. Whether it worked, also when there was nothing to save. */
    save,
    /** What the save bar needs. */
    bar: {
      isOpen: draft !== null,
      problem,
      isSaving,
      onDiscard: () => setState((current) => ({ ...current, draft: null })),
      onSave: () => startSaving(async () => void (await save())),
    },
  };
}
