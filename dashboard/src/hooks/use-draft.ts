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
  problemOf: (settings: Settings) => string | null;
  /** Send settings to the bot, with the answer they're based on. */
  save: (settings: Settings, answer: Answer) => Promise<ActionResult<Answer>>;
}

/** A page's settings while they're changed: what the bot has, what's on the page, and the bar that saves it. */
export function useDraft<Answer, Settings>({ loaded, settingsOf, problemOf, save: send }: DraftOptions<Answer, Settings>) {
  const t = useTranslations();
  // What the bot has, which is what it answered last
  const [answer, setAnswer] = useState(loaded);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [isSaving, startSaving] = useTransition();
  const saved = settingsOf(answer);
  const problem = draft && problemOf(draft);

  /** Change the newest settings, as an undo in a text can come later than other changes. */
  function change(update: (settings: Settings) => Settings) {
    setDraft((current) => {
      const next = update(current ?? saved);
      // Changed back to how it was saved, there's nothing to save
      return JSON.stringify(next) === JSON.stringify(saved) ? null : next;
    });
  }

  async function save() {
    if (!draft) return true;
    const result = await send(draft, answer).catch(() => ({ error: 'unavailable' }) as const);
    if ('error' in result) {
      toast.error(t(`errors.${result.error}`));
      return false;
    }
    setAnswer(result.answer);
    // What was changed while it was saving isn't saved yet
    setDraft((current) => (current === draft ? null : current));
    toast.success(t('dashboard.unsaved.saved'));
    return true;
  }

  useUnsaved(draft && { problem, save });

  return {
    answer,
    /** For what's done right away instead of with the bar, which answers with the newest settings too. */
    setAnswer,
    settings: draft ?? saved,
    change,
    /** What the save bar needs. */
    bar: { isOpen: draft !== null, problem, isSaving, onDiscard: () => setDraft(null), onSave: () => startSaving(async () => void (await save())) },
  };
}
