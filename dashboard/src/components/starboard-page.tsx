'use client';

import type { ServerAnswer, StarboardAnswer, StarboardSettings } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveStarboard } from '@/app/dashboard/[serverId]/starboard/actions';
import { EmojiPicker, emojiPicture, written } from '@/components/editor/emoji-picker';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { PickerSkeleton, SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { NumberInput, TargetList } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';

/** The most stars that can be asked for, until the bot says it, so the text is as long as it will be. */
const LOADING_MAX = 100;

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
interface LayoutProps {
  maxStars: number;
  enabled: React.ReactNode;
  channel: React.ReactNode;
  emoji: React.ReactNode;
  threshold: React.ReactNode;
  ignored: React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ maxStars, enabled, channel, emoji, threshold, ignored, idOf }: LayoutProps) {
  const t = useTranslations('starboardPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('general')}>
        <Setting id={idOf('enabled')} label={t('enabled.label')} hint={t('enabled.hint')}>
          {enabled}
        </Setting>
        <Setting id={idOf('channel')} label={t('channel.label')} hint={t('channel.hint')} wide>
          {channel}
        </Setting>
      </Section>
      <Section title={t('stars')} hint={t('starsHint')}>
        <Setting id={idOf('emoji')} label={t('emoji.label')} hint={t('emoji.hint')}>
          {emoji}
        </Setting>
        <Setting id={idOf('threshold')} label={t('threshold.label')} hint={t('threshold.hint', { max: maxStars })}>
          {threshold}
        </Setting>
        <ListSetting label={t('ignoredChannels.label')} hint={t('ignoredChannels.hint')}>
          {ignored}
        </ListSetting>
      </Section>
    </div>
  );
}

export function StarboardPage({ server, starboard }: { server: ServerAnswer; starboard: StarboardAnswer }) {
  const t = useTranslations();
  const id = useId();
  const { limits, blockedChannels } = starboard;
  const isThreshold = (value: number) => Number.isInteger(value) && value >= 1 && value <= limits.threshold;
  const { settings, change, bar } = useDraft({
    loaded: starboard,
    settingsOf: (loaded) => loaded.settings,
    problemOf: ({ threshold }) => (isThreshold(threshold) ? null : t('starboardPage.problem', { max: limits.threshold })),
    save: (draft, { version }) => saveStarboard(server.id, { settings: draft, version }),
  });
  const set = (changes: Partial<StarboardSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (key: string) => `${id}-${key}`;

  return (
    <>
      <PageHeader title={t('guides.starboard.title')} />
      <Layout
        maxStars={limits.threshold}
        idOf={idOf}
        enabled={<Switch id={idOf('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => set({ enabled })} />}
        channel={
          <ChannelSelect
            id={idOf('channel')}
            server={server}
            value={settings.channelId}
            none={t('starboardPage.channel.none')}
            kinds={POST_CHANNELS}
            blocked={blockedChannels}
            className={SELECT_WIDTH}
            onChange={(channelId) => set({ channelId })}
          />
        }
        emoji={
          <EmojiPicker server={server} bot={false} onPick={(picked) => set({ emoji: typeof picked === 'string' ? picked : written(picked) })}>
            <Button id={idOf('emoji')} type='button' variant='outline' size='icon' aria-label={t('starboardPage.emoji.pick')}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Emoji pictures are tiny and come in the size they're shown in */}
              <img src={emojiPicture(settings.emoji)} alt='' className='size-5 object-contain' />
            </Button>
          </EmojiPicker>
        }
        threshold={
          <NumberInput
            id={idOf('threshold')}
            label={t('starboardPage.threshold.label')}
            value={settings.threshold}
            isValid={isThreshold(settings.threshold)}
            onChange={(threshold) => set({ threshold })}
          />
        }
        ignored={
          <TargetList
            kind='channel'
            server={server}
            max={limits.ignored}
            ids={settings.ignoredChannels}
            onChange={(ignoredChannels) => set({ ignoredChannels })}
          />
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** The starboard page while it loads: the same texts, with skeletons of the controls. */
export function StarboardSkeleton() {
  const t = useTranslations('guides.starboard');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        maxStars={LOADING_MAX}
        idOf={(key) => key}
        enabled={<SwitchSkeleton />}
        channel={<SelectSkeleton />}
        emoji={<Skeleton className='size-8 shrink-0 rounded-lg' />}
        threshold={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
        ignored={<PickerSkeleton />}
      />
    </div>
  );
}
