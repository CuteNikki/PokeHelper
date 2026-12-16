'use client';

import type { ServerAnswer, StickyAnswer, StickySettings } from 'bot/api';
import { Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { saveStickies } from '@/app/dashboard/[serverId]/sticky-messages/actions';
import { MessagePreview } from '@/components/editor/message-preview';
import { TextEditor } from '@/components/editor/text-editor';
import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect } from '@/components/settings/channel-select';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { Count } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { namesOf } from '@/lib/discord/names';
import { EXAMPLE_COLORS, type MessageContent } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

/** The color of a sticky message's box, the bot's blue, as it's posted. */
const STICKY_COLOR = EXAMPLE_COLORS.blue;
/** The channels a sticky message can be in: the ones people chat in. */
const STICKY_CHANNELS: ServerAnswer['channels'][number]['kind'][] = ['text', 'announcement', 'voice', 'stage'];

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
function Layout({ enabled, id, children }: { enabled: React.ReactNode; id?: string; children: React.ReactNode }) {
  const t = useTranslations('stickyPage');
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

/** A sticky message as it's posted: the label above its text, in a box. */
const postOf = (label: string, text: string): MessageContent => ({
  parts: [{ id: 'box', type: 'box', color: null, spoiler: false, blocks: [{ id: 'text', type: 'text', text: `${label}\n${text}`, accessory: null }] }],
});

interface StickySectionProps {
  sticky: StickySettings;
  /** Its place in the list, which tells ones without a channel apart. */
  position: number;
  data: MessageData;
  answer: StickyAnswer;
  /** The channels that others already have. */
  taken: string[];
  onChange: (changes: Partial<StickySettings>) => void;
  onRemove: () => void;
}

/** One sticky message: its channel, its text, and how it looks there. */
function StickySection({ sticky, position, data, answer, taken, onChange, onRemove }: StickySectionProps) {
  const t = useTranslations('stickyPage');
  const id = useId();
  const { server } = data;
  const channel = server.channels.find((entry) => entry.id === sticky.channelId);
  const isGone = sticky.channelId !== '' && !channel;
  const withoutTaken: ServerAnswer = { ...server, channels: server.channels.filter((entry) => entry.id === sticky.channelId || !taken.includes(entry.id)) };

  return (
    <Section
      title={channel ? `#${channel.name}` : t('sticky.title', { position })}
      action={
        <Button type='button' variant='outline' size='sm' onClick={onRemove}>
          {t('sticky.remove')}
        </Button>
      }
    >
      <Setting id={`${id}-channel`} label={t('sticky.channel.label')} hint={isGone ? t('sticky.channel.gone') : t('sticky.channel.hint')} wide>
        <ChannelSelect
          id={`${id}-channel`}
          server={withoutTaken}
          value={sticky.channelId || undefined}
          kinds={STICKY_CHANNELS}
          isForPosts={false}
          blocked={answer.blockedChannels}
          className={SELECT_WIDTH}
          onChange={(channelId) => channelId && onChange({ channelId })}
        />
      </Setting>
      <ListSetting label={t('sticky.text.label')} hint={t('sticky.text.hint')}>
        <TextEditor
          text={sticky.text}
          data={data}
          length={sticky.text.length}
          max={answer.limits.text}
          lengthLabel={t('sticky.text.length')}
          placeholder={t('sticky.text.placeholder')}
          onChange={(text) => onChange({ text })}
        />
      </ListSetting>
      <StickyPreview data={data} label={answer.label} text={sticky.text || t('sticky.text.placeholder')} />
    </Section>
  );
}

function StickyPreview({ data, label, text }: { data: MessageData; label: string; text: string }) {
  const t = useTranslations('stickyPage');
  const names = namesOf(data, useLocale(), useTimeZone());
  return (
    <ListSetting label={t('sticky.preview')}>
      <MessagePreview
        content={postOf(label, text)}
        data={data}
        names={names}
        defaultText={() => null}
        defaultColor={STICKY_COLOR}
        slots={{}}
        onOpen={() => undefined}
      />
    </ListSetting>
  );
}

interface StickyPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  stickies: StickyAnswer;
}

export function StickyPage({ server, bot, stickies }: StickyPageProps) {
  const t = useTranslations();
  const tPage = useTranslations('stickyPage');
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: stickies,
    settingsOf: (loaded) => loaded.settings,
    problemOf: ({ stickies: list }) => {
      if (list.some(({ channelId }) => !channelId)) return tPage('noChannel');
      if (list.some(({ text }) => !text.trim())) return tPage('noText');
      if (list.some(({ text }) => text.length > stickies.limits.text)) return tPage('tooLong', { max: stickies.limits.text });
      return null;
    },
    save: (draft, { version }) => saveStickies(server.id, { settings: draft, version }),
  });
  const { enabled } = settings;
  const list = settings.stickies;
  const { limits } = answer;
  // When the page was opened, as the preview's time
  const [now] = useState(() => Date.now());
  const data: MessageData = { server, bot, placeholders: {}, customMessages: [], now, descriptions: { placeholders: {}, styles: {} } };
  const changeList = (update: (before: StickySettings[]) => StickySettings[]) => change((before) => ({ ...before, stickies: update(before.stickies) }));

  return (
    <>
      <PageHeader title={t('guides.sticky-messages.title')} />
      <Layout id={id} enabled={<Switch id={id} checked={enabled} onCheckedChange={(checked) => change((before) => ({ ...before, enabled: checked }))} />}>
        {list.map((sticky, index) => (
          <StickySection
            // Their place, as the channel can change and be empty
            key={index}
            sticky={sticky}
            position={index + 1}
            data={data}
            answer={answer}
            taken={list.map(({ channelId }) => channelId)}
            onChange={(changes) => changeList((before) => before.map((other, at) => (at === index ? { ...other, ...changes } : other)))}
            onRemove={() => changeList((before) => before.filter((_, at) => at !== index))}
          />
        ))}
        {list.length === 0 && <p className='text-center text-sm text-muted-foreground'>{tPage('none')}</p>}
        <div className='flex items-center gap-2'>
          <Button
            type='button'
            variant='outline'
            disabled={list.length >= limits.stickies}
            onClick={() => changeList((before) => [...before, { channelId: '', text: '' }])}
          >
            <Plus />
            {tPage('add')}
          </Button>
          <Count count={list.length} max={limits.stickies} />
        </div>
      </Layout>
      <SaveBar {...bar} />
    </>
  );
}

/** The sticky messages page while it loads, with none, as most servers have none. */
export function StickySkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.sticky-messages.title')} />
      <Layout enabled={<SwitchSkeleton />}>
        <p className='text-center text-sm text-muted-foreground'>{t('stickyPage.none')}</p>
        <div className='flex items-center gap-2'>
          <Skeleton className='h-8 w-46 rounded-lg' />
        </div>
      </Layout>
    </div>
  );
}
