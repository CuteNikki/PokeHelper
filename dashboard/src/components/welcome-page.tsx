'use client';

import type { ServerAnswer, WelcomeAnswer } from 'bot/api';
import { Hash, Send, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { saveWelcome, testWelcome } from '@/app/dashboard/[serverId]/welcome/actions';
import { MessageEditor } from '@/components/editor/message-editor';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { Button } from '@/components/ui/button';
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUnsaved } from '@/components/unsaved-provider';
import {
  KIND_NAMES,
  MAX_TEXT,
  type MessageKind,
  messageProblem,
  type MessageSettings,
  type Problem,
  problemOf,
  type ServerSettings,
  textsOf,
} from '@/lib/message';
import { type MessageData, unknownPlaceholders } from '@/lib/placeholders';

/** Why a message can't be posted, in words. */
function useProblemText() {
  const t = useTranslations('editor.problems');
  return (problem: Problem) => t(problem, { max: MAX_TEXT.toLocaleString() });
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
  // What the bot has, which is what it answered last
  const [{ messages: saved, version, defaults, placeholders, customMessages, now }, setAnswer] = useState(welcome);
  const [draft, setDraft] = useState<ServerSettings | null>(null);
  const [kind, setKind] = useState<MessageKind>('welcome');
  const [isSaving, startSaving] = useTransition();
  const settings = draft ?? saved;
  const found = draft && problemOf(draft);
  const problem = found && t('welcomePage.problem', { tab: t(`welcomePage.tabs.${found.kind}`), problem: problemText(found.problem) });
  const data: MessageData = { server, bot, placeholders, customMessages, now, descriptions };

  function change(changed: MessageKind, changes: Partial<MessageSettings>) {
    // From the newest settings, as an undo in a message can come later than other changes
    setDraft((current) => {
      const before = current ?? saved;
      const next = { ...before, [changed]: { ...before[changed], ...changes } };
      // Changed back to how it was saved, there's nothing to save
      return JSON.stringify(next) === JSON.stringify(saved) ? null : next;
    });
  }

  async function save() {
    if (!draft) return true;
    const result = await saveWelcome(server.id, { messages: draft, version }).catch(() => ({ error: 'unavailable' }) as const);
    if ('error' in result) {
      toast.error(t(`errors.${result.error}`));
      return false;
    }
    setAnswer(result.answer);
    // What was changed while it was saving isn't saved yet
    setDraft((current) => (current === draft ? null : current));
    toast.success(t('dashboard.unsaved.saved'));
    return true;
  }

  useUnsaved(draft && { problem, save });

  return (
    <>
      <PageHeader title={t('guides.welcome.title')} />
      <Tabs value={kind} onValueChange={(value) => setKind(value as MessageKind)} className='mx-auto w-full max-w-3xl flex-1 gap-6 p-4 md:py-8 xl:max-w-6xl'>
        <TabsList>
          {KIND_NAMES.map((entry) => (
            <TabsTrigger key={entry} value={entry} className='px-4'>
              {t(`welcomePage.tabs.${entry}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {KIND_NAMES.map((entry) => (
          <TabsContent key={entry} value={entry} className='flex flex-col gap-8'>
            <MessageTab data={data} kind={entry} settings={settings[entry]} defaults={defaults} onChange={(changes) => change(entry, changes)} />
          </TabsContent>
        ))}
      </Tabs>
      <SaveBar
        isOpen={draft !== null}
        problem={problem}
        isSaving={isSaving}
        onDiscard={() => setDraft(null)}
        onSave={() => startSaving(async () => void (await save()))}
      />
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
  const problemText = useProblemText();
  const { server } = data;
  const [isTesting, startTesting] = useTransition();
  // Ones the bot can't even see aren't worth listing
  const channels = server.channels.filter((entry) => entry.isText && entry.canView);
  /** The channels by their category, in Discord's order, which keeps them together. */
  const groups = Map.groupBy(channels, (entry) => entry.category);
  // One that was deleted isn't there, so a new one has to be picked
  const channel = channels.find((entry) => entry.id === settings.channelId);
  const found = messageProblem(settings.content);
  const problem = found && problemText(found);
  const unknown = unknownPlaceholders(textsOf(settings.content), data);
  const id = (name: string) => `${kind}-${name}`;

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
    <>
      <MessageEditor
        data={data}
        kind={kind}
        content={settings.content}
        defaults={defaults}
        caption={t(`welcomePage.caption.${kind}`, { name: server.member.name })}
        settings={
          <FieldGroup>
            <Field orientation='horizontal'>
              <FieldLabel htmlFor={id('enabled')}>{t(`welcomePage.enabled.${kind}`)}</FieldLabel>
              <Switch id={id('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => onChange({ enabled })} />
            </Field>
            <Field orientation='horizontal'>
              <FieldLabel htmlFor={id('channel')}>{t('welcomePage.channel')}</FieldLabel>
              <Select value={channel?.id ?? ''} onValueChange={(channelId) => onChange({ channelId })}>
                <SelectTrigger id={id('channel')} className='w-48'>
                  <SelectValue placeholder={t('welcomePage.pickChannel')} />
                </SelectTrigger>
                {/* Under the field and scrolling, as a server's channels would fill the screen */}
                <SelectContent position='popper' align='end' className='max-h-80'>
                  {[...groups].map(([category, list], index) => (
                    <SelectGroup key={category ?? ''}>
                      {index > 0 && <SelectSeparator />}
                      {category && <SelectLabel className='uppercase'>{category}</SelectLabel>}
                      {list.map((entry) => (
                        <SelectItem key={entry.id} value={entry.id} disabled={!entry.canPost}>
                          <Hash />
                          {entry.name}
                          {!entry.canPost && <span className='text-xs'>{t('welcomePage.noAccess')}</span>}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field orientation='horizontal'>
              <FieldContent>
                <FieldLabel htmlFor={id('bots')}>{t('welcomePage.bots')}</FieldLabel>
                <FieldDescription>{t('welcomePage.botsHint')}</FieldDescription>
              </FieldContent>
              <Switch id={id('bots')} checked={settings.bots} onCheckedChange={(bots) => onChange({ bots })} />
            </Field>
          </FieldGroup>
        }
        onChange={(content) => onChange({ content })}
      >
        {unknown.length > 0 && (
          <p role='status' className='flex gap-2 text-sm'>
            <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
            <span className='min-w-0 wrap-break-word'>{t('welcomePage.unknown', { list: unknown.join(', '), count: unknown.length })}</span>
          </p>
        )}
        <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
          <Button variant='outline' disabled={!channel?.canPost || problem !== null || isTesting} onClick={test}>
            <Send />
            {t(`welcomePage.test.${kind}`)}
          </Button>
          <p className='text-sm text-muted-foreground'>{testHint()}</p>
        </div>
      </MessageEditor>
    </>
  );
}
