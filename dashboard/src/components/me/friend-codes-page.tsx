'use client';

import type { FriendCodeGameName, MeAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveFriendCodes } from '@/app/dashboard/me/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton } from '@/components/settings/skeletons';
import { Input } from '@/components/ui/input';
import { useDraft } from '@/hooks/use-draft';

/** The games in the order they're shown, like in Discord. */
const GAMES: FriendCodeGameName[] = ['nintendoSwitch', 'pokemonGo', 'pokemonSleep', 'tcgPocket'];

const digitsOf = (code: string) => code.replace(/\D/g, '');

function Layout({ idOf, controls }: { idOf: (game: FriendCodeGameName) => string; controls: Record<FriendCodeGameName, React.ReactNode> }) {
  const t = useTranslations('me.friendCodes');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.codes')} hint={t('hint')}>
        {GAMES.map((game) => (
          <Setting key={game} id={idOf(game)} label={t(`games.${game}`)} wide>
            {controls[game]}
          </Setting>
        ))}
      </Section>
    </div>
  );
}

export function FriendCodesPage({ me }: { me: MeAnswer }) {
  const t = useTranslations('me');
  const id = useId();
  const idOf = (game: FriendCodeGameName) => `${id}-${game}`;
  const examples = me.limits.friendCodeExamples;
  // A code has as many digits as the made-up one, whatever is typed between them
  const isCode = (game: FriendCodeGameName, code: string | null) => !code?.trim() || digitsOf(code).length === digitsOf(examples[game]).length;
  const { settings, change, bar } = useDraft({
    loaded: me,
    settingsOf: (loaded) => loaded.friendCodes,
    problemOf: (draft) => {
      const wrong = GAMES.find((game) => !isCode(game, draft[game]));
      return wrong ? t('friendCodes.problem', { game: t(`friendCodes.games.${wrong}`), example: examples[wrong] }) : null;
    },
    save: (draft) => saveFriendCodes(draft),
  });

  return (
    <>
      <PageHeader title={t('friendCodes.title')} />
      <Layout
        idOf={idOf}
        controls={
          Object.fromEntries(
            GAMES.map((game) => [
              game,
              <Input
                key={game}
                id={idOf(game)}
                value={settings[game] ?? ''}
                placeholder={examples[game]}
                inputMode='numeric'
                autoComplete='off'
                aria-invalid={!isCode(game, settings[game])}
                className={`font-mono ${SELECT_WIDTH}`}
                onChange={(event) => change((before) => ({ ...before, [game]: event.target.value || null }))}
              />,
            ]),
          ) as Record<FriendCodeGameName, React.ReactNode>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function FriendCodesSkeleton() {
  const t = useTranslations('me.friendCodes');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(game) => game}
        controls={Object.fromEntries(GAMES.map((game) => [game, <SelectSkeleton key={game} />])) as Record<FriendCodeGameName, React.ReactNode>}
      />
    </div>
  );
}
