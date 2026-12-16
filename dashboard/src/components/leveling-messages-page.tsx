'use client';

import type { LevelingMessage, LevelingMessageKind, LevelingMessagesAnswer, ServerAnswer } from 'bot/api';
import { Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useId, useState } from 'react';

import { saveLevelingMessages } from '@/app/dashboard/[serverId]/leveling/messages/actions';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { MessageTabs } from '@/components/editor/message-tabs';
import { ExamplesMenu } from '@/components/editor/examples-menu';
import { TextEditor } from '@/components/editor/text-editor';
import { UnknownPlaceholders } from '@/components/editor/unknown-placeholders';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLeaving } from '@/components/unsaved-provider';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { lineExamples } from '@/lib/line-examples';
import { LEVELING_MESSAGE_KINDS, levelingExamples, levelingMessagesProblem, levelingPlaceholders, LINE_PLACEHOLDER } from '@/lib/leveling';
import { textsOf } from '@/lib/message';
import { serverPath } from '@/lib/pages';
import type { MessageData } from '@/lib/placeholders';

/** Where an announcement goes, which is set on the leveling page with everything else about it. */
function PlaceSection({ kind, hint, children }: { kind: LevelingMessageKind; hint: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('levelingMessagesPage');
  return (
    <Section title={t('place.title')}>
      <Setting label={t(`place.label.${kind}`)} hint={hint} wide>
        {children}
      </Setting>
    </Section>
  );
}

/** How the line looks that one of the message's placeholders puts in. */
function LineSection({ kind, action, children }: { kind: LevelingMessageKind; action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('levelingMessagesPage.line');
  const about = kind === 'levelUp' ? 'rewards' : 'ranking';
  return (
    <Section title={t(`${about}.title`)} hint={t(`${about}.hint`, { placeholder: `{${LINE_PLACEHOLDER[kind]}}` })} action={action}>
      {children}
    </Section>
  );
}

interface LevelingMessagesPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  messages: LevelingMessagesAnswer;
  descriptions: MessageData['descriptions'];
  /** The one that's open at first. */
  first: LevelingMessageKind;
}

export function LevelingMessagesPage({ server, bot, messages, descriptions, first }: LevelingMessagesPageProps) {
  const t = useTranslations();
  const tPage = useTranslations('levelingMessagesPage');
  const tEditor = useTranslations('editor');
  const tPlaceholders = useTranslations('levelingMessagesPage.placeholders');
  const problemText = useProblemText();
  const { leaveLink } = useLeaving();
  const id = useId();
  const [kind, setKind] = useState(first);
  const { answer, settings, change, bar } = useDraft({
    loaded: messages,
    settingsOf: (loaded) => loaded.messages,
    problemOf: (draft) => {
      const tooLong = LEVELING_MESSAGE_KINDS.find((entry) => (draft[entry].line?.length ?? 0) > messages.limits.line);
      if (tooLong) return t('welcomePage.problem', { tab: tPage(`tabs.${tooLong}`), problem: tPage('line.tooLong', { max: messages.limits.line }) });
      const found = levelingMessagesProblem(draft);
      return found && t('welcomePage.problem', { tab: tPage(`tabs.${found.kind}`), problem: problemText(found.problem) });
    },
    save: (draft, { version }) => saveLevelingMessages(server.id, { messages: draft, version }),
  });
  const { defaults, people, channels, customMessages, now, limits } = answer;
  const levelingPath = serverPath(server.id, 'leveling');

  /** What each placeholder is. Those about the winner are the ones about any member, under their own name. */
  const describe = (names: string[]) =>
    Object.fromEntries(
      names.map((name) => {
        const key = name.replace('.', '-');
        const own = tPlaceholders.has(key as never) ? tPlaceholders(key as never) : undefined;
        return [name, own ?? descriptions.placeholders[name.replace(/^winner/, 'user')] ?? ''];
      }),
    );
  const dataWith = (placeholders: MessageData['placeholders']): MessageData => ({
    server,
    bot,
    placeholders,
    people,
    customMessages,
    now,
    descriptions: { ...descriptions, placeholders: describe(Object.keys(placeholders)) },
  });

  function placeHint(entry: LevelingMessageKind) {
    const { isOn, channelId } = channels[entry];
    if (!isOn) return tPage('place.off');
    if (channelId === null) return tPage('place.anywhere');
    const channel = server.channels.find(({ id }) => id === channelId);
    return channel ? tPage('place.channel', { channel: channel.name }) : tPage('place.gone');
  }

  return (
    <>
      <PageHeader title={tPage('title')} back={{ href: levelingPath, label: t('guides.leveling.title') }} />
      <MessageTabs kinds={LEVELING_MESSAGE_KINDS} labelOf={(entry) => tPage(`tabs.${entry}`)} kind={kind} onChange={setKind}>
        {(entry) => {
          const { content, line, places } = settings[entry];
          const placesId = `${id}-${entry}`;
          const defaultLine = defaults[entry].line;
          const placeholders = levelingPlaceholders({ line: line || defaultLine, places }, entry, answer);
          const data = dataWith(placeholders.message);
          const set = (changes: Partial<LevelingMessage>) => change((before) => ({ ...before, [entry]: { ...before[entry], ...changes } }));
          return (
            <MessageEditor
              data={data}
              content={content}
              defaultText={(id) => defaults[entry].texts[id] ?? null}
              defaultColor={defaults[entry].color}
              examples={levelingExamples(entry, defaults, tEditor)}
              previewHint={tPage(`previewHint.${entry}`)}
              settings={
                <PlaceSection kind={entry} hint={placeHint(entry)}>
                  <Button variant='outline' asChild>
                    <a href={levelingPath} onClick={leaveLink}>
                      <Settings2 />
                      {tPage('place.change')}
                    </a>
                  </Button>
                </PlaceSection>
              }
              more={
                <LineSection
                  kind={entry}
                  action={
                    <ExamplesMenu
                      examples={lineExamples(entry === 'levelUp' ? 'rewards' : 'ranking', defaultLine, tEditor)}
                      onPick={(example) => {
                        set({
                          line: example.line === defaultLine ? null : example.line,
                          ...(example.places && { places: Math.min(example.places, limits.places) }),
                        });
                        toast(tEditor('lineReplaced'), { action: { label: tEditor('undo'), onClick: () => set({ line, places }) } });
                      }}
                    />
                  }
                >
                  {entry !== 'levelUp' && (
                    <Setting id={placesId} label={tPage('line.places.label')} hint={tPage('line.places.hint')} wide>
                      <Select value={String(places)} onValueChange={(value) => set({ places: Number(value) })}>
                        <SelectTrigger id={placesId} className={SELECT_WIDTH}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: limits.places }, (_, index) => String(index + 1)).map((count) => (
                            <SelectItem key={count} value={count}>
                              {count}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Setting>
                  )}
                  <TextEditor
                    text={line ?? defaultLine}
                    data={dataWith(placeholders.line)}
                    length={(line ?? defaultLine).length}
                    max={limits.line}
                    lengthLabel={tPage('line.length')}
                    placeholder={defaultLine}
                    onChange={(changed) => set({ line: changed === defaultLine ? null : changed })}
                  />
                </LineSection>
              }
              onChange={(changed) => set({ content: changed })}
            >
              <UnknownPlaceholders texts={textsOf(content)} data={data} />
              <UnknownPlaceholders texts={line ? [line] : []} data={dataWith(placeholders.line)} />
            </MessageEditor>
          );
        }}
      </MessageTabs>
      <SaveBar {...bar} />
    </>
  );
}

/** The page while it loads: the same texts, with skeletons of the default message. */
export function LevelingMessagesSkeleton() {
  const t = useTranslations();
  const tPage = useTranslations('levelingMessagesPage');
  return (
    <div aria-busy>
      <PageHeader title={tPage('title')} back={{ label: t('guides.leveling.title') }} />
      <MessageTabs kinds={LEVELING_MESSAGE_KINDS} labelOf={(entry) => tPage(`tabs.${entry}`)} kind='levelUp'>
        {(entry) => (
          <EditorLayout
            previewHint={tPage(`previewHint.${entry}`)}
            settings={
              <PlaceSection
                kind={entry}
                // As long as what it says while nothing was changed
                hint={<span className='animate-pulse rounded-md bg-muted text-transparent'>{tPage(entry === 'levelUp' ? 'place.anywhere' : 'place.off')}</span>}
              >
                <Skeleton className='h-8 w-28 rounded-lg' />
              </PlaceSection>
            }
            preview={<Skeleton className='h-53.5 rounded-xl sm:h-46.5' />}
            action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
            message={<Skeleton className='h-59 rounded-lg sm:h-44' />}
            more={
              <LineSection kind={entry} action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}>
                <Skeleton className='h-23 rounded-lg sm:h-22' />
              </LineSection>
            }
          />
        )}
      </MessageTabs>
    </div>
  );
}
