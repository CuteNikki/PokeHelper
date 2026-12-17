'use client';

import type { JoinRolesSettings, ServerAnswer, WelcomeAnswer } from 'bot/api';
import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useTransition } from 'react';
import { toast } from 'sonner';

import { drawWelcomeCard, saveWelcome, testWelcome } from '@/app/dashboard/[serverId]/welcome/actions';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { UnknownPlaceholders } from '@/components/editor/unknown-placeholders';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { PREVIEW_PAGE } from '@/components/settings/preview-columns';
import { ChannelSelect } from '@/components/settings/channel-select';
import { ListSetting } from '@/components/settings/list-setting';
import { PickerSkeleton } from '@/components/settings/skeletons';
import { TargetList } from '@/components/settings/target-list';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { examplesFor, type MessageKind, messageProblem, type MessageSettings, problemOf, textsOf } from '@/lib/message';
import { withoutSlots } from '@/lib/discord/parts';
import type { CardTools, MessageData } from '@/lib/placeholders';

interface GeneralSectionProps {
  kind: MessageKind;
  /** The controls, which are skeletons while the settings load, so nothing moves when they come. */
  enabled: React.ReactNode;
  channel: React.ReactNode;
  bots: React.ReactNode;
}

interface JoinRolesSectionProps {
  /** The controls, which are skeletons while the settings load. */
  enabled: React.ReactNode;
  members: React.ReactNode;
  bots: React.ReactNode;
}

/** The roles everyone gets when they join, which go with the welcome message as both are about who joins. */
function JoinRolesSection({ enabled, members, bots }: JoinRolesSectionProps) {
  const t = useTranslations('welcomePage.joinRoles');
  return (
    <Section title={t('title')} hint={t('hint')}>
      <Setting id={JOIN_ROLES_ID} label={t('enabled.label')} hint={t('enabled.hint')}>
        {enabled}
      </Setting>
      <ListSetting label={t('members.label')} hint={t('members.hint')}>
        {members}
      </ListSetting>
      <ListSetting label={t('bots.label')} hint={t('bots.hint')}>
        {bots}
      </ListSetting>
    </Section>
  );
}

const JOIN_ROLES_ID = 'join-roles-enabled';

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
  /** Which of the two messages the page is for. */
  kind: MessageKind;
}

export function WelcomePage({ server, bot, welcome, descriptions, kind }: WelcomePageProps) {
  const t = useTranslations();
  const problemText = useProblemText();
  const { answer, settings, change, bar } = useDraft({
    loaded: welcome,
    settingsOf: ({ messages, joinRoles }) => ({ messages, joinRoles }),
    problemOf: ({ messages }) => {
      const found = problemOf(messages);
      return found && problemText(found.problem);
    },
    save: (changed, { version }) => saveWelcome(server.id, { ...changed, version }),
  });
  const { defaults, placeholders, customMessages, now, limits } = answer;
  const { joinRoles } = settings;
  const changeRoles = (changes: Partial<JoinRolesSettings>) => change((before) => ({ ...before, joinRoles: { ...before.joinRoles, ...changes } }));
  const roleList = (key: 'memberRoles' | 'botRoles') => (
    <TargetList kind='role' server={server} max={limits.joinRoles} ids={joinRoles[key]} givable onChange={(ids) => changeRoles({ [key]: ids })} />
  );
  // The same while the page is open, so a card is only drawn again when it changes
  const cards = useMemo<CardTools>(
    () => ({ ...answer.cards, presets: answer.cards.presets[kind], draw: (card) => drawWelcomeCard(server.id, card) }),
    [answer.cards, kind, server.id],
  );
  const data: MessageData = { server, bot, placeholders, customMessages, now, descriptions, cards };

  const changeMessage = (changed: MessageKind, changes: Partial<MessageSettings>) =>
    change((before) => ({ ...before, messages: { ...before.messages, [changed]: { ...before.messages[changed], ...changes } } }));

  return (
    <>
      <PageHeader title={t(`welcomePage.titles.${kind}`)} />
      <div className={PREVIEW_PAGE}>
        <MessageTab
          data={data}
          kind={kind}
          settings={settings.messages[kind]}
          defaults={defaults}
          joinRoles={
            kind === 'welcome' && (
              <JoinRolesSection
                enabled={<Switch id={JOIN_ROLES_ID} checked={joinRoles.enabled} onCheckedChange={(enabled) => changeRoles({ enabled })} />}
                members={roleList('memberRoles')}
                bots={roleList('botRoles')}
              />
            )
          }
          onChange={(changes) => changeMessage(kind, changes)}
        />
      </div>
      <SaveBar {...bar} />
    </>
  );
}

interface MessageTabProps {
  data: MessageData;
  kind: MessageKind;
  settings: MessageSettings;
  defaults: WelcomeAnswer['defaults'];
  /** The join roles, on the welcome page only. */
  joinRoles: React.ReactNode;
  onChange: (changes: Partial<MessageSettings>) => void;
}

function MessageTab({ data, kind, settings, defaults, joinRoles, onChange }: MessageTabProps) {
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
      examples={examplesFor(kind, defaults, tEditor, data.cards?.presets)}
      previewHint={tEditor('preview.hint')}
      settings={
        <>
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
          {joinRoles}
        </>
      }
      onChange={(content) => onChange({ content: withoutSlots(content) })}
    >
      <UnknownPlaceholders texts={textsOf(settings.content)} content={settings.content} data={data} />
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

/** The welcome or farewell page while it loads: the same texts, with skeletons of the controls and of the default message. */
export function WelcomeSkeleton({ kind }: { kind: MessageKind }) {
  const t = useTranslations();
  const toggle = <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />;
  return (
    <div aria-busy>
      <PageHeader title={t(`welcomePage.titles.${kind}`)} />
      <div className={PREVIEW_PAGE}>
        <EditorLayout
          previewHint={t('editor.preview.hint')}
          settings={
            <>
              <GeneralSection kind={kind} enabled={toggle} channel={<Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />} bots={toggle} />
              {kind === 'welcome' && <JoinRolesSection enabled={toggle} members={<PickerSkeleton />} bots={<PickerSkeleton />} />}
            </>
          }
          preview={
            <>
              <Skeleton className={kind === 'welcome' ? 'h-77 rounded-xl sm:h-59.5' : 'h-56.5 rounded-xl sm:h-48'} />
              <div className='flex flex-col gap-2'>
                <Skeleton className='h-8 w-40 rounded-lg' />
                <Skeleton className='h-10 w-full rounded-md sm:h-5 sm:w-72' />
              </div>
            </>
          }
          action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
          message={<Skeleton className='h-59 rounded-lg sm:h-44' />}
        />
      </div>
    </div>
  );
}
