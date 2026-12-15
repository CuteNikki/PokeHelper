'use client';

import type { WelcomeAnswer } from 'bot/api';
import { cn } from 'cn';
import { LayoutTemplate } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';

import { MessagePreview } from '@/components/editor/message-preview';
import { PartList } from '@/components/editor/part-list';
import { useTimeZone } from '@/components/local-time';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { blocksOf, findBlock } from '@/lib/discord/parts';
import { namesOf } from '@/lib/discord/names';
import { countComponents, examplesFor, MAX_PARTS, type MessageContent, type MessageKind } from '@/lib/message';
import type { MessageData } from '@/lib/placeholders';

interface MessageEditorProps {
  data: MessageData;
  kind: MessageKind;
  content: MessageContent;
  /** What the bot uses where nothing was picked. */
  defaults: WelcomeAnswer['defaults'];
  caption: string;
  onChange: (content: MessageContent) => void;
  /** Shown under the preview. */
  children: React.ReactNode;
}

/** The message as Discord shows it, on top of the list of its parts, where it's changed: the preview follows every change right away. */
export function MessageEditor({ data, kind, content, defaults, caption, onChange, children }: MessageEditorProps) {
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
    toast('Message replaced', { action: { label: 'Undo', onClick: () => onChange(content) } });
  }

  return (
    <section aria-label='Message' className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <p className='text-sm text-muted-foreground'>{caption}</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='outline'>
              <LayoutTemplate />
              Examples
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-64'>
            {examplesFor(kind, defaults).map((example) => (
              <DropdownMenuItem key={example.name} className='flex-col items-start gap-0' onSelect={() => startFrom(example.content)}>
                {example.name}
                <span className='text-xs text-muted-foreground'>{example.description}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className='grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_28rem]'>
        {/* On top on narrow screens, and beside the list on wide ones, where it stays in sight while the list scrolls */}
        <div className='flex flex-col gap-4 xl:sticky xl:top-18 xl:order-last'>
          <MessagePreview content={content} data={data} names={names} defaultText={defaultText} defaultColor={defaults.color[kind]} onOpen={show} />
          {children}
        </div>
        <div className='flex flex-col gap-2'>
          <div className='flex flex-wrap items-baseline justify-between gap-x-4'>
            <h3 className='text-sm font-medium'>Parts</h3>
            <p className={cn('text-xs text-muted-foreground tabular-nums', components > MAX_PARTS && 'text-destructive')}>
              {components}/{MAX_PARTS} components
            </p>
          </div>
          <PartList
            content={content}
            data={data}
            defaultText={defaultText}
            defaultColor={defaults.color[kind]}
            textLength={textLength}
            open={open}
            added={added}
            onToggle={toggle}
            onAdd={(id) => {
              setAdded(id);
              setOpen((current) => new Set(current).add(id));
            }}
            onChange={onChange}
          />
        </div>
      </div>
    </section>
  );
}
