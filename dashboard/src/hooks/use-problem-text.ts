'use client';

import { useLocale, useTranslations } from 'next-intl';

import { MAX_TEXT, type Problem } from '@/lib/message';

/** Why a message can't be saved or posted, in words. */
export function useProblemText() {
  const t = useTranslations('editor.problems');
  const locale = useLocale();
  return (problem: Problem, maxText = MAX_TEXT) => t(problem, { max: maxText.toLocaleString(locale) });
}
