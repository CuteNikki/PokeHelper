'use client';

import type { ServerAnswer, WelcomeAnswer } from 'bot/api';
import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { saveWelcome, testWelcome } from '@/app/dashboard/[serverId]/welcome/actions';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { MessageTabs } from '@/components/editor/message-tabs';
import { UnknownPlaceholders } from '@/components/editor/unknown-placeholders';
import { FeatureOffNotice } from '@/components/feature-off-notice';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect } from '@/components/settings/channel-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { examplesFor, KIND_NAMES, type MessageKind, messageProblem, type MessageSettings, problemOf, textsOf } from '@/lib/message';
import { withoutSlots } from '@/lib/discord/parts';
import type { MessageData } from '@/lib/placeholders';

interface GeneralSectionProps {
  kind: MessageKind;
  /** The controls, which are skeletons while the settings load, so nothing moves when they come. */
  enabled: React.ReactNode;
  channel: React.ReactNode;
  bots: React.ReactNode;
}

/** The ID of a setting's control. */
const idOf = (kind: MessageKind, name: 'enabled' | 'channel' | 'bots') => `${kind}-${name}`;

function GeneralSection({ kind, enabled, channel, bots }: GeneralSectionProps) {
  const t = useTranslations('welcomePage');
  return (
    <Section title={t('general')}>
      <Setting id={idOf(kind, 'enabled')} label={t(`enabled.${kind}`)} hint={t(`enabledHint.${kind}`)}>
        {enabled}
      </Setting>
      <Setting id={idOf(kind, 'channel')} label={t('channel')} hint={t('channelHint')} wide>
        {channel}
      </Setting>
      <Setting id={idOf(kind, 'bots')} label={t('bots')} hint={t('botsHint')}>
        {bots}
      </Setting>
    </Section>
  );
}

interface WelcomePageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  welcome: WelcomeAnswer;
  descriptions: MessageData['descriptions'];
}

export function WelcomePage({ server, bot, welcome, descriptions }: WelcomePageProps) {
  const t = useTranslations();
  const problemText = useProblemText();
  const [kind, setKind] = useState<MessageKind>('welcome');
  const { answer, settings, change, bar } = useDraft({
    loaded: welcome,
    settingsOf: ({ messages }) => messages,
    problemOf: (messages) => {
      const found = problemOf(messages);
      return found && t('welcomePage.problem', { tab: t(`welcomePage.tabs.${found.kind}`), problem: problemText(found.problem) });
    },
    save: (messages, { version }) => saveWelcome(server.id, { messages, version }),
  });
  const { defaults, placeholders, customMessages, now } = answer;
  const data: MessageData = { server, bot, placeholders, customMessages, now, descriptions };

  const changeMessage = (changed: MessageKind, changes: Partial<MessageSettings>) =>
    change((before) => ({ ...before, [changed]: { ...before[changed], ...changes } }));

  return (
    <>
      <PageHeader title={t('guides.welcome.title')} />
      <MessageTabs
        kinds={KIND_NAMES}
        labelOf={(entry) => t(`welcomePage.tabs.${entry}`)}
        kind={kind}
        onChange={setKind}
        notice={<FeatureOffNotice serverId={server.id} feature='welcome' enabled={welcome.isOn} text={t('welcomePage.off')} button={t('welcomePage.turnOn')} />}
      >
        {(entry) => (
          <MessageTab data={data} kind={entry} settings={settings[entry]} defaults={defaults} onChange={(changes) => changeMessage(entry, changes)} />
        )}
      </MessageTabs>
      <SaveBar {...bar} />
    </>
  );
}

interface MessageTabProps {
  data: MessageData;
  kind: MessageKind;
  settings: MessageSettings;
  defaults: WelcomeAnswer['defaults'];
  onChange: (changes: Partial<MessageSettings>) => void;
}

function MessageTab({ data, kind, settings, defaults, onChange }: MessageTabProps) {
  const t = useTranslations();
  const tEditor = useTranslations('editor');
  const problemText = useProblemText();
  const { server } = data;
  const [isTesting, startTesting] = useTransition();
  // One that was deleted isn't there, so a new one has to be picked
  const channel = server.channels.find((entry) => entry.id === settings.channelId);
  const found = messageProblem(settings.content);
  const problem = found && problemText(found);

  function test() {
    startTesting(async () => {
      const result = await testWelcome(server.id, { kind, channelId: settings.channelId, content: settings.content }).catch(
        () => ({ error: 'unavailable' }) as const,
      );
      if ('error' in result) toast.error(t(`errors.${result.error}`));
      else
        toast.success(t('welcomePage.posted', { channel: channel?.name ?? '' }), {
          action: { label: t('welcomePage.open'), onClick: () => window.open(result.answer.url, '_blank', 'noopener') },
        });
    });
  }

  function testHint() {
    if (!channel) return t('welcomePage.hintChannel');
    if (!channel.canPost) return t('welcomePage.hintAccess', { bot: data.bot.name, channel: channel.name });
    return problem ?? t('welcomePage.hintReady', { channel: channel.name });
  }

  return (
    <MessageEditor
      data={data}
      content={settings.content}
      defaultText={() => defaults.text[kind]}
      defaultColor={defaults.color[kind]}
      examples={examplesFor(kind, defaults, tEditor)}
      previewHint={tEditor('preview.hint')}
      settings={
        <GeneralSection
          kind={kind}
          enabled={<Switch id={idOf(kind, 'enabled')} checked={settings.enabled} onCheckedChange={(enabled) => onChange({ enabled })} />}
          channel={
            <ChannelSelect
              id={idOf(kind, 'channel')}
              server={server}
              value={settings.channelId}
              className={SELECT_WIDTH}
              onChange={(channelId) => onChange({ channelId })}
            />
          }
          bots={<Switch id={idOf(kind, 'bots')} checked={settings.bots} onCheckedChange={(bots) => onChange({ bots })} />}
        />
      }
      onChange={(content) => onChange({ content: withoutSlots(content) })}
    >
      <UnknownPlaceholders texts={textsOf(settings.content)} data={data} />
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
        <Button variant='outline' disabled={!channel?.canPost || problem !== null || isTesting} onClick={test}>
          <Send />
          {t(`welcomePage.test.${kind}`)}
        </Button>
        <p className='text-sm text-muted-foreground'>{testHint()}</p>
      </div>
    </MessageEditor>
  );
}

/** The welcome page while it loads: the same texts, with skeletons of the controls and of the default message. */
export function WelcomeSkeleton() {
  const t = useTranslations();
  const toggle = <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />;
  return (
    <div aria-busy>
      <PageHeader title={t('guides.welcome.title')} />
      <MessageTabs kinds={KIND_NAMES} labelOf={(entry) => t(`welcomePage.tabs.${entry}`)} kind='welcome'>
        {(kind) => (
          <EditorLayout
            previewHint={t('editor.preview.hint')}
            settings={<GeneralSection kind={kind} enabled={toggle} channel={<Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />} bots={toggle} />}
            preview={
              <>
                <Skeleton className='h-77 rounded-xl sm:h-59.5' />
                <div className='flex flex-col gap-2'>
                  <Skeleton className='h-8 w-40 rounded-lg' />
                  <Skeleton className='h-10 w-full rounded-md sm:h-5 sm:w-72' />
                </div>
              </>
            }
            action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
            message={<Skeleton className='h-59 rounded-lg sm:h-44' />}
          />
        )}
      </MessageTabs>
    </div>
  );
}
