'use client';

import type { WelcomeAnswer } from 'bot/api';
import { LayoutTemplate } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';

import { MessagePreview } from '@/components/editor/message-preview';
import { PartList } from '@/components/editor/part-list';
import { useTimeZone } from '@/components/local-time';
import { Section } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { blocksOf, findBlock } from '@/lib/discord/parts';
import { namesOf } from '@/lib/discord/names';
import { countComponents, examplesFor, type MessageContent, type MessageKind } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

interface MessageEditorProps {
  data: MessageData;
  kind: MessageKind;
  content: MessageContent;
  /** What the bot uses where nothing was picked. */
  defaults: WelcomeAnswer['defaults'];
  /** The page's settings for the message, over the editor and beside the preview. */
  settings: React.ReactNode;
  onChange: (content: MessageContent) => void;
  /** Shown under the preview. */
  children: React.ReactNode;
}

interface EditorLayoutProps {
  settings: React.ReactNode;
  preview: React.ReactNode;
  /** The button beside the message's title. */
  action: React.ReactNode;
  message: React.ReactNode;
}

/** Where the settings, the preview and the message go, also while they load. */
export function EditorLayout({ settings, preview, action, message }: EditorLayoutProps) {
  const t = useTranslations('editor');
  return (
    // One grid for the page's settings and the message, so their edges line up: the settings and the list on the left, the preview
    // on the right from the top, where it stays in sight while the list scrolls. On narrow screens it's between the two. A preview taller
    // than both rows makes the list's row taller, not the settings', which would push the list down
    <div className='grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_31rem] xl:grid-rows-[auto_1fr]'>
      {settings}
      <Section title={t('preview.title')} hint={t('preview.hint')} className='xl:sticky xl:top-18 xl:col-start-2 xl:row-span-2 xl:row-start-1'>
        {preview}
      </Section>
      <Section title={t('message')} hint={t('messageHint')} action={action}>
        {message}
      </Section>
    </div>
  );
}

/** The message as Discord shows it, on top of the list of its parts, where it's changed: the preview follows every change right away. */
export function MessageEditor({ data, kind, content, defaults, settings, onChange, children }: MessageEditorProps) {
  const t = useTranslations('editor');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  /** The part that was just added, which takes the focus. */
  const [added, setAdded] = useState<string | null>(null);
  const names = namesOf(data, useLocale(), useTimeZone());
  const defaultText = defaults.text[kind];
  const components = countComponents(content);
  /** All texts together, which Discord limits for the whole message. */
  const textLength = blocksOf(content).reduce((sum, block) => sum + (block.type === 'text' ? (block.text ?? defaultText).length : 0), 0);

  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  function show(id: string) {
    // Only blocks have fields to open
    if (!findBlock(content, id)) return;
    // Open right away, so it's scrolled to with its fields
    flushSync(() => setOpen((current) => new Set(current).add(id)));
    document.getElementById(`part-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function startFrom(example: MessageContent) {
    setOpen(new Set());
    onChange(example);
    toast(t('replaced'), { action: { label: t('undo'), onClick: () => onChange(content) } });
  }

  return (
    <EditorLayout
      settings={settings}
      preview={
        <>
          <MessagePreview content={content} data={data} names={names} defaultText={defaultText} defaultColor={defaults.color[kind]} onOpen={show} />
          {children}
        </>
      }
      action={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='outline' className='shrink-0'>
              <LayoutTemplate />
              {t('examples')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-64'>
            {examplesFor(kind, defaults, t).map((example) => (
              <DropdownMenuItem key={example.name} className='flex-col items-start gap-0' onSelect={() => startFrom(example.content)}>
                {example.name}
                <span className='text-xs text-muted-foreground'>{example.description}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      }
      message={
        <PartList
          content={content}
          data={data}
          defaultText={defaultText}
          defaultColor={defaults.color[kind]}
          textLength={textLength}
          components={components}
          open={open}
          added={added}
          onToggle={toggle}
          onAdd={(id) => {
            setAdded(id);
            setOpen((current) => new Set(current).add(id));
          }}
          onChange={onChange}
        />
      }
    />
  );
}
