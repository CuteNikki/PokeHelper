'use client';

import { Hash, Send, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { MessageEditor } from '@/components/editor/message-editor';
import { SaveBar } from '@/components/save-bar';
import { useSettings } from '@/components/settings-provider';
import { Button } from '@/components/ui/button';
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { KIND_NAMES, TAB_NAMES, type MessageKind, type MessageSettings, textsOf } from '@/lib/message';
import { unknownPlaceholders } from '@/lib/placeholders';
import { MEMBER, type Server } from '@/lib/sample';

const KINDS: Record<MessageKind, { enabled: string; preview: string; test: string }> = {
  welcome: {
    enabled: 'Post a message when someone joins',
    preview: `How it looks when ${MEMBER.name} joins. Click any part to change it.`,
    test: 'Simulate a join',
  },
  leave: {
    enabled: 'Post a message when someone leaves',
    preview: `How it looks when ${MEMBER.name} leaves. Click any part to change it.`,
    test: 'Simulate a leave',
  },
};

export function WelcomePage({ server }: { server: Server }) {
  const { saved, draft, problem, setDraft, save } = useSettings();
  const [kind, setKind] = useState<MessageKind>('welcome');
  const settings = draft?.serverId === server.id ? draft.settings : saved[server.id];

  function change(changed: MessageKind, changes: Partial<MessageSettings>) {
    const next = { ...settings, [changed]: { ...settings[changed], ...changes } };
    // Changed back to how it was saved, there's nothing to save
    const isSaved = JSON.stringify(next) === JSON.stringify(saved[server.id]);
    setDraft(isSaved ? null : { serverId: server.id, settings: next });
  }

  return (
    <>
      <header className='sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background px-4'>
        <SidebarTrigger />
        <h1 className='font-medium'>Welcome and leave</h1>
      </header>
      <Tabs value={kind} onValueChange={(value) => setKind(value as MessageKind)} className='mx-auto w-full max-w-3xl flex-1 gap-6 p-4 md:py-8'>
        <TabsList>
          {KIND_NAMES.map((entry) => (
            <TabsTrigger key={entry} value={entry} className='px-4'>
              {TAB_NAMES[entry]}
            </TabsTrigger>
          ))}
        </TabsList>
        {KIND_NAMES.map((entry) => (
          <TabsContent key={entry} value={entry} className='flex flex-col gap-8'>
            <MessageTab server={server} kind={entry} settings={settings[entry]} onChange={(changes) => change(entry, changes)} />
          </TabsContent>
        ))}
      </Tabs>
      <SaveBar
        isOpen={draft !== null}
        problem={problem}
        onDiscard={() => setDraft(null)}
        onSave={() => {
          save();
          toast.success('Saved');
        }}
      />
    </>
  );
}

function MessageTab({
  server,
  kind,
  settings,
  onChange,
}: {
  server: Server;
  kind: MessageKind;
  settings: MessageSettings;
  onChange: (changes: Partial<MessageSettings>) => void;
}) {
  const channel = server.channels.find((entry) => entry.id === settings.channelId);
  const unknown = unknownPlaceholders(textsOf(settings.content), server);
  const id = (name: string) => `${kind}-${name}`;

  return (
    <>
      <FieldGroup>
        <Field orientation='horizontal'>
          <FieldLabel htmlFor={id('enabled')}>{KINDS[kind].enabled}</FieldLabel>
          <Switch id={id('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => onChange({ enabled })} />
        </Field>
        <Field orientation='horizontal'>
          <FieldLabel htmlFor={id('channel')}>Channel</FieldLabel>
          <Select value={settings.channelId ?? ''} onValueChange={(channelId) => onChange({ channelId })}>
            <SelectTrigger id={id('channel')} className='w-48'>
              <SelectValue placeholder='Pick a channel' />
            </SelectTrigger>
            <SelectContent>
              {server.channels.map((entry) => (
                <SelectItem key={entry.id} value={entry.id} disabled={!entry.postable}>
                  <Hash />
                  {entry.name}
                  {!entry.postable && <span className='text-xs'>(no access)</span>}
                </SelectItem>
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

      <MessageEditor server={server} kind={kind} content={settings.content} caption={KINDS[kind].preview} onChange={(content) => onChange({ content })}>
        {unknown.length > 0 && (
          <p role='status' className='flex gap-2 text-sm'>
            <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
            <span className='min-w-0 wrap-break-word'>
              {unknown.join(', ')} {unknown.length === 1 ? "isn't a placeholder" : "aren't placeholders"}, so it stays as typed.
            </span>
          </p>
        )}
        <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
          <Button variant='outline' disabled={!channel} onClick={() => toast(`This will post the message in #${channel?.name}, with you as the member.`)}>
            <Send />
            {KINDS[kind].test}
          </Button>
          <p className='text-sm text-muted-foreground'>
            {channel ? `Posts it in #${channel.name}, with you as the member.` : 'Pick a channel first, nothing is posted without one.'}
          </p>
        </div>
      </MessageEditor>
    </>
  );
}
