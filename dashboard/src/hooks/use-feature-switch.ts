'use client';

import type { FeatureCardName } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';

import { switchFeature } from '@/app/dashboard/[serverId]/actions';

/** Turns a feature on or off right away. It shows what was picked until the page knows, or goes back if it didn't work. */
export function useFeatureSwitch(serverId: string, feature: FeatureCardName, enabled: boolean) {
  const t = useTranslations('errors');
  const [isEnabled, setEnabled] = useOptimistic(enabled);
  const [isSwitching, startSwitching] = useTransition();

  const turn = (next: boolean) =>
    startSwitching(async () => {
      setEnabled(next);
      const result = await switchFeature(serverId, feature, next).catch(() => ({ error: 'unavailable' }) as const);
      if ('error' in result) toast.error(t(result.error));
    });
  return { isEnabled, isSwitching, turn };
}
