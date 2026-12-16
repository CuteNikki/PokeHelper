'use client';

import type { FeatureName } from 'bot/api';

import { Button } from '@/components/ui/button';
import { useFeatureSwitch } from '@/hooks/use-feature-switch';

interface FeatureOffNoticeProps {
  serverId: string;
  feature: FeatureName;
  enabled: boolean;
  text: string;
  button: string;
}

/** Says that a feature was turned off on the overview, on pages that have no switch for all of it, and turns it on again. */
export function FeatureOffNotice({ serverId, feature, enabled, text, button }: FeatureOffNoticeProps) {
  const { isEnabled, turn } = useFeatureSwitch(serverId, feature, enabled);
  if (isEnabled) return null;
  return (
    <div role='status' className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border bg-muted/40 p-4 text-sm'>
      <p className='min-w-0'>{text}</p>
      <Button size='sm' onClick={() => turn(true)}>
        {button}
      </Button>
    </div>
  );
}
