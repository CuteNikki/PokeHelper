'use client';

import type { BirthdaysAnswer, BirthdaySettings, ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useId } from 'react';

import { saveBirthdays } from '@/app/dashboard/[serverId]/birthdays/actions';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { ExamplesMenu } from '@/components/editor/examples-menu';
import { TextEditor } from '@/components/editor/text-editor';
import { UnknownPlaceholders } from '@/components/editor/unknown-placeholders';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { PREVIEW_PAGE } from '@/components/settings/preview-columns';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useCardTools } from '@/hooks/use-card-tools';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { lineExamples } from '@/lib/line-examples';
import { AGE_LINE, birthdayExamples, birthdayPlaceholders } from '@/lib/birthdays';
import { messageProblem, textsOf } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

interface GeneralSectionProps {
  /** The controls, which are skeletons while the settings load, so nothing moves when they come. */
  enabled: React.ReactNode;
  channel: React.ReactNode;
  role: React.ReactNode;
  idOf: (key: string) => string;
}

function GeneralSection({ enabled, channel, role, idOf }: GeneralSectionProps) {
  const t = useTranslations('birthdaysPage');
  return (
    <Section title={t('general')}>
      <Setting id={idOf('enabled')} label={t('enabled.label')} hint={t('enabled.hint')}>
        {enabled}
      </Setting>
      <Setting id={idOf('channel')} label={t('channel.label')} hint={t('channel.hint')} wide>
        {channel}
      </Setting>
      <Setting id={idOf('role')} label={t('role.label')} hint={t('role.hint')} wide>
        {role}
      </Setting>
    </Section>
  );
}

function AgeSection({ action, children }: { action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('birthdaysPage.age');
  return (
    <Section title={t('title')} hint={t('hint', { placeholder: `{${AGE_LINE}}` })} action={action}>
      {children}
    </Section>
  );
}

interface BirthdaysPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  birthdays: BirthdaysAnswer;
  descriptions: MessageData['descriptions'];
}

export function BirthdaysPage({ server, bot, birthdays, descriptions }: BirthdaysPageProps) {
  const t = useTranslations();
  const tPage = useTranslations('birthdaysPage');
  const tEditor = useTranslations('editor');
  const problemText = useProblemText();
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: birthdays,
    settingsOf: (loaded) => loaded.settings,
    problemOf: ({ content, ageLine }) => {
      if ((ageLine?.length ?? 0) > birthdays.limits.line) return tPage('age.tooLong', { max: birthdays.limits.line });
      const problem = messageProblem(content);
      return problem && problemText(problem);
    },
    save: (draft, { version }) => saveBirthdays(server.id, { settings: draft, version }),
  });
  const { defaults, customMessages, now, limits, blockedChannels } = answer;
  const cards = useCardTools(server.id, answer.cards);
  const { content, ageLine } = settings;
  const set = (changes: Partial<BirthdaySettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (key: string) => `${id}-${key}`;

  const own = { age: tPage('placeholders.age'), [AGE_LINE]: tPage('placeholders.text'), birthday: tPage('placeholders.birthday') };
  const dataWith = (placeholders: MessageData['placeholders']): MessageData => ({
    server,
    bot,
    placeholders,
    customMessages,
    now,
    cards: cards.birthday,
    descriptions: { ...descriptions, placeholders: { ...descriptions.placeholders, ...own } },
  });
  const line = ageLine ?? defaults.ageLine;
  const placeholders = birthdayPlaceholders(ageLine || defaults.ageLine, answer);
  const data = dataWith(placeholders.message);

  return (
    <>
      <PageHeader title={t('guides.birthdays.title')} />
      <div className={PREVIEW_PAGE}>
        <MessageEditor
          data={data}
          content={content}
          defaultText={(textId) => defaults.texts[textId] ?? null}
          defaultColor={defaults.color}
          examples={birthdayExamples(answer, tEditor)}
          previewHint={tPage('previewHint')}
          settings={
            <GeneralSection
              idOf={idOf}
              enabled={<Switch id={idOf('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => set({ enabled })} />}
              channel={
                <ChannelSelect
                  id={idOf('channel')}
                  server={server}
                  value={settings.channelId}
                  none={tPage('channel.none')}
                  kinds={POST_CHANNELS}
                  blocked={blockedChannels}
                  className={SELECT_WIDTH}
                  // Birthdays start turned off, so picking the first channel turns them on too
                  onChange={(channelId) => change((before) => ({ ...before, channelId, enabled: before.enabled || (!before.channelId && channelId !== null) }))}
                />
              }
              role={<RoleSelect id={idOf('role')} server={server} value={settings.roleId} className={SELECT_WIDTH} onChange={(roleId) => set({ roleId })} />}
            />
          }
          more={
            <AgeSection
              action={
                <ExamplesMenu
                  examples={lineExamples('age', defaults.ageLine, tEditor)}
                  onPick={(example) => {
                    set({ ageLine: example.line === defaults.ageLine ? null : example.line });
                    toast(tEditor('lineReplaced'), { action: { label: tEditor('undo'), onClick: () => set({ ageLine }) } });
                  }}
                />
              }
            >
              <TextEditor
                text={line}
                data={dataWith(placeholders.line)}
                length={line.length}
                max={limits.line}
                lengthLabel={tPage('age.length')}
                placeholder={defaults.ageLine}
                onChange={(changed) => set({ ageLine: changed === defaults.ageLine ? null : changed })}
              />
            </AgeSection>
          }
          onChange={(changed) => set({ content: changed })}
        >
          <UnknownPlaceholders texts={textsOf(content)} content={content} data={data} />
          <UnknownPlaceholders texts={ageLine ? [ageLine] : []} data={dataWith(placeholders.line)} />
        </MessageEditor>
      </div>
      <SaveBar {...bar} />
    </>
  );
}

/** The birthdays page while it loads: the same texts, with skeletons of the controls and of the default message. */
export function BirthdaysSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.birthdays.title')} />
      <div className={PREVIEW_PAGE}>
        <EditorLayout
          previewHint={t('birthdaysPage.previewHint')}
          settings={<GeneralSection idOf={(key) => key} enabled={<SwitchSkeleton />} channel={<SelectSkeleton />} role={<SelectSkeleton />} />}
          preview={<Skeleton className='h-30 rounded-xl sm:h-34' />}
          action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
          message={<Skeleton className='h-59 rounded-lg sm:h-44' />}
          more={
            <AgeSection action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}>
              <Skeleton className='h-23 rounded-lg sm:h-22' />
            </AgeSection>
          }
        />
      </div>
    </div>
  );
}
