'use client';

import type { AlertPosts, ServerAnswer, SocialAlertAnswer, SocialAlertSettings } from 'bot/api';
import { ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { deleteSocialAlert, saveSocialAlert } from '@/app/dashboard/[serverId]/social-alerts/actions';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { MessageTabs } from '@/components/editor/message-tabs';
import { UnknownPlaceholders } from '@/components/editor/unknown-placeholders';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { DeleteItem } from '@/components/settings/delete-item';
import { PREVIEW_PAGE } from '@/components/settings/preview-columns';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { messageProblem, slotExamples, textsOf } from '@/lib/message';
import { serverPath } from '@/lib/pages';
import type { MessageData } from '@/lib/placeholders';
import { hasStreams } from '@/lib/social-alerts';

/** Its two messages: for what's new, and for a stream that starts. */
type MessageKind = 'message' | 'live';
const MESSAGE_KINDS: MessageKind[] = ['message', 'live'];
const POSTS: AlertPosts[] = ['all', 'videos', 'streams'];

interface SettingsSectionProps {
  id?: string;
  action?: React.ReactNode;
  enabled: React.ReactNode;
  channel: React.ReactNode;
  role: React.ReactNode;
  /** Only for platforms with streams. */
  posts?: React.ReactNode;
}

function SettingsSection({ id, action, enabled, channel, role, posts }: SettingsSectionProps) {
  const t = useTranslations('socialAlertsPage.settings');
  const idOf = (name: string) => id && `${id}-${name}`;
  return (
    <Section title={t('title')} action={action}>
      <Setting id={idOf('enabled')} label={t('enabled.label')} hint={t('enabled.hint')}>
        {enabled}
      </Setting>
      <Setting id={idOf('channel')} label={t('channel.label')} hint={t('channel.hint')} wide>
        {channel}
      </Setting>
      <Setting id={idOf('role')} label={t('role.label')} hint={t('role.hint')} wide>
        {role}
      </Setting>
      {posts && (
        <Setting id={idOf('posts')} label={t('posts.label')} hint={t('posts.hint')} wide>
          {posts}
        </Setting>
      )}
    </Section>
  );
}

function DeleteSection({ id, children }: { id?: string; children: React.ReactNode }) {
  const t = useTranslations('socialAlertsPage.delete');
  return (
    <Section title={t('section')}>
      <Setting id={id && `${id}-delete`} label={t('label')} hint={t('hint')}>
        {children}
      </Setting>
    </Section>
  );
}

interface SocialAlertPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  alert: SocialAlertAnswer;
  descriptions: MessageData['descriptions'];
}

export function SocialAlertPage({ server, bot, alert, descriptions }: SocialAlertPageProps) {
  const t = useTranslations('socialAlertsPage');
  const tEditor = useTranslations('editor');
  const tPlaceholders = useTranslations('socialAlertsPage.placeholders');
  const problemText = useProblemText();
  const id = useId();
  const [kind, setKind] = useState<MessageKind>('message');
  const withStreams = hasStreams(alert.platform);
  const { answer, settings, change, bar } = useDraft({
    loaded: alert,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft) => {
      const found = MESSAGE_KINDS.map((entry) => ({ entry, content: entry === 'live' ? draft.liveMessage : draft.message }))
        .map(({ entry, content }) => ({ entry, problem: content && messageProblem(content) }))
        .find(({ problem }) => problem);
      if (!found?.problem) return null;
      return withStreams
        ? t('problem', { tab: t(`tabs.${found.entry === 'live' ? 'live' : alert.platform}`), problem: problemText(found.problem) })
        : problemText(found.problem);
    },
    save: (draft, { version }) => saveSocialAlert(server.id, alert.id, { settings: draft, version }),
  });
  const set = (changes: Partial<SocialAlertSettings>) => change((before) => ({ ...before, ...changes }));
  const listPath = serverPath(server.id, 'social-alerts');
  /** Where its link goes: an artist's page on Apple Music, a podcast's feed, or the platform. */
  const linkName = alert.platform === 'music' ? 'Apple Music' : t(`platforms.${alert.platform === 'podcast' ? 'rss' : alert.platform}`);

  /** What each placeholder is: the alert's own ones from this page, the server's like everywhere. */
  const describe = (names: string[]) =>
    Object.fromEntries(
      names.map((name) => {
        const key = name.replace('.', '-');
        return [name, tPlaceholders.has(key as never) ? tPlaceholders(key as never) : (descriptions.placeholders[name] ?? '')];
      }),
    );
  const dataOf = (entry: MessageKind): MessageData => {
    const placeholders = (entry === 'live' ? answer.placeholders.live : null) ?? answer.placeholders.message;
    return {
      server,
      bot,
      placeholders,
      customMessages: answer.customMessages,
      now: answer.now,
      descriptions: { ...descriptions, placeholders: describe(Object.keys(placeholders)) },
    };
  };

  const settingsSection = (
    <SettingsSection
      id={id}
      action={
        <Button variant='outline' size='sm' asChild>
          <a href={answer.link} target='_blank' rel='noreferrer'>
            <ExternalLink />
            {t('settings.open', { platform: linkName })}
          </a>
        </Button>
      }
      enabled={<Switch id={`${id}-enabled`} checked={settings.enabled} onCheckedChange={(enabled) => set({ enabled })} />}
      channel={
        <ChannelSelect
          id={`${id}-channel`}
          server={server}
          value={settings.channelId}
          kinds={POST_CHANNELS}
          blocked={answer.blockedChannels}
          className={SELECT_WIDTH}
          onChange={(channelId) => channelId && set({ channelId })}
        />
      }
      role={
        <RoleSelect id={`${id}-role`} server={server} value={settings.roleId} givable={false} className={SELECT_WIDTH} onChange={(roleId) => set({ roleId })} />
      }
      posts={
        withStreams && (
          <Select value={settings.posts} onValueChange={(posts) => set({ posts: posts as AlertPosts })}>
            <SelectTrigger id={`${id}-posts`} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {POSTS.map((posts) => (
                <SelectItem key={posts} value={posts}>
                  {t(`settings.posts.${posts}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      }
    />
  );
  const deleteSection = (
    <DeleteSection id={id}>
      <DeleteItem
        id={`${id}-delete`}
        texts={{
          button: t('delete.button'),
          title: t('delete.title', { name: answer.shownName }),
          hint: t('delete.final'),
          confirm: t('delete.confirm'),
          cancel: t('new.cancel'),
          done: t('delete.done'),
        }}
        listPath={listPath}
        onDelete={() => deleteSocialAlert(server.id, alert.id)}
      />
    </DeleteSection>
  );

  const editorOf = (entry: MessageKind) => {
    const content = (entry === 'live' ? settings.liveMessage : null) ?? settings.message;
    const defaults = (entry === 'live' ? answer.defaults.live : null) ?? answer.defaults.message;
    const data = dataOf(entry);
    return (
      <MessageEditor
        data={data}
        content={content}
        defaultText={(textId) => defaults.texts[textId] ?? null}
        defaultColor={defaults.color}
        examples={slotExamples(defaults.content, null, tEditor)}
        previewHint={t(`previewHint.${entry}`)}
        settings={settingsSection}
        more={deleteSection}
        onChange={(changed) => set(entry === 'live' ? { liveMessage: changed } : { message: changed })}
      >
        <UnknownPlaceholders texts={textsOf(content)} content={content} data={data} />
      </MessageEditor>
    );
  };

  return (
    <>
      <PageHeader title={answer.shownName} back={{ href: listPath, label: t('back') }} />
      {withStreams ? (
        <MessageTabs kinds={MESSAGE_KINDS} labelOf={(entry) => t(`tabs.${entry === 'live' ? 'live' : alert.platform}`)} kind={kind} onChange={setKind}>
          {editorOf}
        </MessageTabs>
      ) : (
        <div className={PREVIEW_PAGE}>{editorOf('message')}</div>
      )}
      <SaveBar {...bar} />
    </>
  );
}

/** A social alert while it loads, like one of YouTube or Twitch, which most are: with their tabs and what they post. */
export function SocialAlertSkeleton() {
  const t = useTranslations('socialAlertsPage');
  const select = <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <MessageTabs kinds={MESSAGE_KINDS} labelOf={(entry) => t(`tabs.${entry === 'live' ? 'live' : 'youtube'}`)} kind='message'>
        {() => (
          <EditorLayout
            previewHint={t('previewHint.message')}
            settings={
              <SettingsSection
                action={<Skeleton className='h-7 w-32 shrink-0 rounded-lg' />}
                enabled={<SwitchSkeleton />}
                channel={select}
                role={select}
                posts={select}
              />
            }
            preview={
              <>
                <Skeleton className='h-60 rounded-xl' />
                <div className='flex h-5 items-center'>
                  <Skeleton className='h-4 w-48' />
                </div>
              </>
            }
            action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
            message={<Skeleton className='h-44 rounded-lg' />}
            more={
              <DeleteSection>
                <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />
              </DeleteSection>
            }
          />
        )}
      </MessageTabs>
    </div>
  );
}
