'use client';

import { LayoutTemplate } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';

import { MessagePreview } from '@/components/editor/message-preview';
import { PartList } from '@/components/editor/part-list';
import { useTimeZone } from '@/components/local-time';
import { PreviewColumns } from '@/components/settings/preview-columns';
import { Section } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { blocksOf, findBlock } from '@/lib/discord/parts';
import { namesOf } from '@/lib/discord/names';
import { countComponents, type Example, type MessageContent } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

interface MessageEditorProps {
  data: MessageData;
  content: MessageContent;
  /** What a text says that wasn't changed, or null if each is written. */
  defaultText: string | null;
  /** The color of a box that has none picked, or null if it then has none. */
  defaultColor: number | null;
  /** Messages to start from. */
  examples: Example[];
  /** What the preview is, under its title. */
  previewHint: string;
  /** The page's settings for the message, over the editor and beside the preview. */
  settings: React.ReactNode;
  onChange: (content: MessageContent) => void;
  /** Shown under the preview. */
  children: React.ReactNode;
  /** More sections, after the message. */
  more?: React.ReactNode;
}

interface EditorLayoutProps {
  previewHint: string;
  settings: React.ReactNode;
  preview: React.ReactNode;
  /** The button beside the message's title. */
  action: React.ReactNode;
  message: React.ReactNode;
  more?: React.ReactNode;
}

/** Where the settings, the preview and the message go, also while they load. */
export function EditorLayout({ previewHint, settings, preview, action, message, more }: EditorLayoutProps) {
  const t = useTranslations('editor');
  return (
    <PreviewColumns settings={settings} hint={previewHint} preview={preview}>
      <div className='grid grid-cols-1 gap-6'>
        <Section title={t('message')} hint={t('messageHint')} action={action}>
          {message}
        </Section>
        {more}
      </div>
    </PreviewColumns>
  );
}

/** The message as Discord shows it, on top of the list of its parts, where it's changed: the preview follows every change right away. */
export function MessageEditor({ data, content, defaultText, defaultColor, examples, previewHint, settings, onChange, children, more }: MessageEditorProps) {
  const t = useTranslations('editor');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  /** The part that was just added, which takes the focus. */
  const [added, setAdded] = useState<string | null>(null);
  const names = namesOf(data, useLocale(), useTimeZone());
  const components = countComponents(content);
  /** All texts together, which Discord limits for the whole message. */
  const textLength = blocksOf(content).reduce((sum, block) => sum + (block.type === 'text' ? (block.text ?? defaultText ?? '').length : 0), 0);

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
      previewHint={previewHint}
      more={more}
      settings={settings}
      preview={
        <>
          <MessagePreview content={content} data={data} names={names} defaultText={defaultText} defaultColor={defaultColor} onOpen={show} />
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
            {examples.map((example) => (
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
          defaultColor={defaultColor}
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
