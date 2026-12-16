'use client';

import type { FeatureCardName } from 'bot/api';
import { cn } from 'cn';

import { Switch } from '@/components/ui/switch';
import { useFeatureSwitch } from '@/hooks/use-feature-switch';

interface FeatureSwitchProps {
  serverId: string;
  feature: FeatureCardName;
  enabled: boolean;
  /** What it's called, for screen readers. */
  name: string;
  /** How many of it are active, which only counts while it's on. */
  count?: string;
}

/** Turns a feature on or off on its card. */
export function FeatureSwitch({ serverId, feature, enabled, name, count }: FeatureSwitchProps) {
  const { isEnabled, isSwitching, turn } = useFeatureSwitch(serverId, feature, enabled);
  return (
    <>
      {/* Keeps its place, so the title beside it doesn't wrap differently. Phones have no room for it */}
      {count && <span className={cn('max-sm:hidden', !isEnabled && 'invisible')}>{count}</span>}
      <Switch aria-label={name} aria-busy={isSwitching} checked={isEnabled} onCheckedChange={(next) => !isSwitching && turn(next)} />
    </>
  );
}
