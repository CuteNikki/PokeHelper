'use client';

import type { FeaturesAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';

import { usePicks } from '@/components/picks-provider';
import { ItemList, ItemRow } from '@/components/settings/item-list';
import { Section } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { guideOf } from '@/lib/docs';
import { cardOf, FEATURE_GROUPS, serverPath } from '@/lib/pages';

const PAGES = FEATURE_GROUPS.flatMap(({ pages }) => pages);

/**
 * What they picked on the website before adding the bot, with what's still to set up. Without the server and its features it's the same
 * list while they load. Nothing without picks.
 */
export function PickedList({ serverId, features }: { serverId?: string; features?: FeaturesAnswer }) {
  const t = useTranslations();
  const tList = useTranslations('designs.planner.dashboard');
  const { picks, setPicks } = usePicks();
  if (picks.length === 0) return null;
  return (
    <Section
      title={tList('title')}
      hint={tList('hint')}
      action={
        <Button variant='ghost' size='sm' onClick={() => setPicks([])}>
          {tList('clear')}
        </Button>
      }
    >
      <ItemList count={picks.length} none='' footer={false}>
        {picks.map((slug) => {
          const { icon, feature } = guideOf(slug);
          const page = PAGES.find((candidate) => candidate.feature === feature);
          if (!page) return null;
          const state = features?.[cardOf(page)];
          // Some have no switch, and are used once there's one of them
          const isOn = Boolean(state && (state.enabled ?? state.count));
          return (
            <ItemRow
              key={slug}
              href={serverId ? serverPath(serverId, page.path) : ''}
              icon={icon}
              name={t(`guides.${slug}.title`)}
              hint={t(`guides.${slug}.about`)}
              // Its place is kept while it loads
              state={{ tone: isOn ? 'good' : 'idle', label: state ? tList(isOn ? 'on' : 'off') : '\u00a0' }}
            />
          );
        })}
      </ItemList>
    </Section>
  );
}
