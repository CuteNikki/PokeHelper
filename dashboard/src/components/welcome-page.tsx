'use client';

import type { ServerAnswer, WelcomeAnswer } from 'bot/api';
import { Hash, Send, TriangleAlert } from 'lucide-react';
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
import { ERRORS } from '@/lib/errors';
import { KIND_NAMES, type MessageKind, messageProblem, type MessageSettings, problemOf, type ServerSettings, TAB_NAMES, textsOf } from '@/lib/message';
import { type MessageData, unknownPlaceholders } from '@/lib/placeholders';

const KINDS: Record<MessageKind, { enabled: string; event: string; test: string }> = {
  welcome: { enabled: 'Post a message when someone joins', event: 'joins', test: 'Simulate a join' },
  leave: { enabled: 'Post a message when someone leaves', event: 'leaves', test: 'Simulate a leave' },
};

interface WelcomePageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  welcome: WelcomeAnswer;
}

export function WelcomePage({ server, bot, welcome }: WelcomePageProps) {
  // What the bot has, which is what it answered last
  const [{ messages: saved, version, defaults, placeholders, now }, setAnswer] = useState(welcome);
  const [draft, setDraft] = useState<ServerSettings | null>(null);
  const [kind, setKind] = useState<MessageKind>('welcome');
  const [isSaving, startSaving] = useTransition();
  const settings = draft ?? saved;
  const problem = draft && problemOf(draft);
  const data: MessageData = { server, bot, placeholders, now };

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
      toast.error(ERRORS[result.error]);
      return false;
    }
    setAnswer(result.answer);
    // What was changed while it was saving isn't saved yet
    setDraft((current) => (current === draft ? null : current));
    toast.success('Saved');
    return true;
  }

  useUnsaved(draft && { problem, save });

  return (
    <>
      <PageHeader title='Welcome and leave' />
      <Tabs value={kind} onValueChange={(value) => setKind(value as MessageKind)} className='mx-auto w-full max-w-3xl flex-1 gap-6 p-4 md:py-8 xl:max-w-6xl'>
        <TabsList>
          {KIND_NAMES.map((entry) => (
            <TabsTrigger key={entry} value={entry} className='px-4'>
              {TAB_NAMES[entry]}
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
  const { server } = data;
  const [isTesting, startTesting] = useTransition();
  // Ones the bot can't even see aren't worth listing
  const channels = server.channels.filter((entry) => entry.isText && entry.canView);
  /** The channels by their category, in Discord's order, which keeps them together. */
  const groups = Map.groupBy(channels, (entry) => entry.category);
  // One that was deleted isn't there, so a new one has to be picked
  const channel = channels.find((entry) => entry.id === settings.channelId);
  const problem = messageProblem(settings.content);
  const unknown = unknownPlaceholders(textsOf(settings.content), data);
  const id = (name: string) => `${kind}-${name}`;

  function test() {
    startTesting(async () => {
      const result = await testWelcome(server.id, { kind, channelId: settings.channelId, content: settings.content }).catch(
        () => ({ error: 'unavailable' }) as const,
      );
      if ('error' in result) toast.error(ERRORS[result.error]);
      else toast.success(`Posted in #${channel?.name}`, { action: { label: 'Open', onClick: () => window.open(result.answer.url, '_blank', 'noopener') } });
    });
  }

  function testHint() {
    if (!channel) return 'Pick a channel first, nothing is posted without one.';
    if (!channel.canPost) return `${data.bot.name} can't post in #${channel.name}. Allow it to there, or pick another channel.`;
    return problem ?? `Posts it in #${channel.name}, with you as the member.`;
  }

  return (
    <>
      <MessageEditor
        data={data}
        kind={kind}
        content={settings.content}
        defaults={defaults}
        caption={`How it looks when ${server.member.name} ${KINDS[kind].event}. Click a part in the preview to open it here.`}
        settings={
          <FieldGroup>
            <Field orientation='horizontal'>
              <FieldLabel htmlFor={id('enabled')}>{KINDS[kind].enabled}</FieldLabel>
              <Switch id={id('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => onChange({ enabled })} />
            </Field>
            <Field orientation='horizontal'>
              <FieldLabel htmlFor={id('channel')}>Channel</FieldLabel>
              <Select value={channel?.id ?? ''} onValueChange={(channelId) => onChange({ channelId })}>
                <SelectTrigger id={id('channel')} className='w-48'>
                  <SelectValue placeholder='Pick a channel' />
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
                          {!entry.canPost && <span className='text-xs'>(no access)</span>}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field orientation='horizontal'>
              <FieldContent>
                <FieldLabel htmlFor={id('bots')}>For bots too</FieldLabel>
                <FieldDescription>Otherwise only people get a message.</FieldDescription>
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
            <span className='min-w-0 wrap-break-word'>
              {unknown.join(', ')} {unknown.length === 1 ? "isn't a placeholder, so it stays as typed." : "aren't placeholders, so they stay as typed."}
            </span>
          </p>
        )}
        <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
          <Button variant='outline' disabled={!channel?.canPost || problem !== null || isTesting} onClick={test}>
            <Send />
            {KINDS[kind].test}
          </Button>
          <p className='text-sm text-muted-foreground'>{testHint()}</p>
        </div>
      </MessageEditor>
    </>
  );
}
