'use client';

import type { ServerAnswer, TempVoiceAnswer, TempVoiceCreatorSettings } from 'bot/api';
import { Plus, TriangleAlert, Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveTempVoice } from '@/app/dashboard/[serverId]/temporary-voice/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { CategorySelect } from '@/components/settings/category-select';
import { ChannelSelect } from '@/components/settings/channel-select';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { Count } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
interface LayoutProps {
  enabled: React.ReactNode;
  id?: string;
  children: React.ReactNode;
}

function Layout({ enabled, id, children }: LayoutProps) {
  const t = useTranslations('temporaryVoicePage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('general')}>
        <Setting id={id} label={t('enabled.label')} hint={t('enabled.hint')}>
          {enabled}
        </Setting>
      </Section>
      {children}
    </div>
  );
}

interface CreatorSectionProps {
  creator: TempVoiceCreatorSettings;
  /** Its place in the list, which tells ones without a channel apart. */
  position: number;
  server: ServerAnswer;
  answer: TempVoiceAnswer;
  /** The channels that others are already for. */
  taken: string[];
  onChange: (changes: Partial<TempVoiceCreatorSettings>) => void;
  onRemove: () => void;
}

/** One join channel: which it is, and where its channels go and what they're called. */
function CreatorSection({ creator, position, server, answer, taken, onChange, onRemove }: CreatorSectionProps) {
  const t = useTranslations('temporaryVoicePage');
  const id = useId();
  const { blockedChannels, temporaryChannels, blockedCategories, canUseServer, limits } = answer;
  const channel = server.channels.find((entry) => entry.id === creator.channelId);
  const isGone = creator.channelId !== '' && !channel;
  // A category that was deleted counts as none, like the bot does it
  const categoryId = creator.categoryId ?? channel?.categoryId ?? null;
  const category = server.categories.find((entry) => entry.id === categoryId);
  const canMake = category ? !blockedCategories.includes(category.id) : canUseServer;
  // Another join channel's, or someone's own
  const withoutTaken: ServerAnswer = {
    ...server,
    channels: server.channels.filter((entry) => entry.id === creator.channelId || ![...taken, ...temporaryChannels].includes(entry.id)),
  };

  return (
    <Section
      title={channel?.name ?? t('creator.title', { position })}
      action={
        <Button type='button' variant='outline' size='sm' onClick={onRemove}>
          {t('creator.remove')}
        </Button>
      }
    >
      <Setting id={`${id}-enabled`} label={t('creator.enabled.label')} hint={t('creator.enabled.hint')}>
        <Switch id={`${id}-enabled`} checked={creator.enabled} onCheckedChange={(enabled) => onChange({ enabled })} />
      </Setting>
      <Setting id={`${id}-channel`} label={t('creator.channel.label')} hint={isGone ? t('creator.channel.gone') : t('creator.channel.hint')} wide>
        <ChannelSelect
          id={`${id}-channel`}
          server={withoutTaken}
          value={creator.channelId || undefined}
          kinds={['voice']}
          isForPosts={false}
          blocked={blockedChannels}
          className={SELECT_WIDTH}
          onChange={(channelId) => channelId && onChange({ channelId })}
        />
      </Setting>
      <Setting id={`${id}-category`} label={t('creator.category.label')} hint={t('creator.category.hint')} wide>
        <CategorySelect
          id={`${id}-category`}
          server={server}
          value={creator.categoryId}
          none={t('creator.category.none')}
          blocked={blockedCategories}
          className={SELECT_WIDTH}
          onChange={(picked) => onChange({ categoryId: picked })}
        />
      </Setting>
      <Setting id={`${id}-prefix`} label={t('creator.prefix.label')} hint={t('creator.prefix.hint')} wide>
        <Input
          id={`${id}-prefix`}
          value={creator.prefix}
          maxLength={limits.prefix}
          placeholder='🔊︱'
          className={SELECT_WIDTH}
          onChange={(event) => onChange({ prefix: event.target.value })}
        />
      </Setting>
      <p className='flex items-center gap-2 text-sm text-muted-foreground'>
        <span className='shrink-0'>{t('creator.example')}</span>
        <Volume2 className='size-4 shrink-0' />
        <span className='min-w-0 truncate whitespace-pre text-foreground'>{`${creator.prefix}${server.member.name}`}</span>
      </p>
      {channel && !canMake && (
        <p role='status' className='flex gap-2 text-sm text-muted-foreground'>
          <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
          <span className='min-w-0'>{category ? t('creator.blocked', { category: category.name }) : t('creator.blockedServer')}</span>
        </p>
      )}
    </Section>
  );
}

export function TempVoicePage({ server, tempVoice }: { server: ServerAnswer; tempVoice: TempVoiceAnswer }) {
  const t = useTranslations();
  const tPage = useTranslations('temporaryVoicePage');
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: tempVoice,
    settingsOf: (loaded) => loaded.settings,
    problemOf: ({ creators }) => (creators.some(({ channelId }) => !channelId) ? tPage('noChannel') : null),
    save: (draft, { version }) => saveTempVoice(server.id, { settings: draft, version }),
  });
  const { creators, enabled } = settings;
  const { limits } = answer;
  const changeCreators = (update: (list: TempVoiceCreatorSettings[]) => TempVoiceCreatorSettings[]) =>
    change((before) => ({ ...before, creators: update(before.creators) }));
  const add = () => changeCreators((list) => [...list, { id: crypto.randomUUID(), enabled: true, channelId: '', categoryId: null, prefix: '' }]);

  return (
    <>
      <PageHeader title={t('guides.temporary-voice.title')} />
      <Layout id={id} enabled={<Switch id={id} checked={enabled} onCheckedChange={(checked) => change((before) => ({ ...before, enabled: checked }))} />}>
        {creators.map((creator, index) => (
          <CreatorSection
            key={creator.id}
            creator={creator}
            position={index + 1}
            server={server}
            answer={answer}
            taken={creators.map(({ channelId }) => channelId)}
            onChange={(changes) => changeCreators((list) => list.map((other) => (other.id === creator.id ? { ...other, ...changes } : other)))}
            onRemove={() => changeCreators((list) => list.filter((other) => other.id !== creator.id))}
          />
        ))}
        {creators.length === 0 && <p className='text-center text-sm text-muted-foreground'>{tPage('none')}</p>}
        <div className='flex items-center gap-2'>
          <Button type='button' variant='outline' disabled={creators.length >= limits.creators} onClick={add}>
            <Plus />
            {tPage('add')}
          </Button>
          <Count count={creators.length} max={limits.creators} />
        </div>
      </Layout>
      <SaveBar {...bar} />
    </>
  );
}

/** The temporary voice page while it loads, with one join channel, as most servers have. */
export function TempVoiceSkeleton() {
  const t = useTranslations('guides.temporary-voice');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout enabled={<SwitchSkeleton />}>
        <Skeleton className='h-139 rounded-2xl sm:h-97' />
        <Skeleton className='h-8 w-52 rounded-lg sm:w-38' />
      </Layout>
    </div>
  );
}
