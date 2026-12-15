'use client';

import { cn } from 'cn';

import { DiscordMessage, DiscordWindow, type Person } from '@/components/home/discord';
import { useSteps } from '@/components/motion';

export interface ChatMessage {
  from: Person;
  content: React.ReactNode;
}

/** How long one reads before the next message comes, and the last one stays, in milliseconds. */
const READ = 1900;
const REST = 6000;

interface ChatProps {
  channel: string;
  /** What's happening in it, for those who can't see it. */
  label: string;
  messages: ChatMessage[];
  /** How many are there from the beginning, so the channel isn't empty. */
  start: number;
  /** Has to set a height, as the messages come in without moving anything else. */
  className: string;
}

/** A channel people are chatting in. The messages come in one after another, and it starts over in the end. */
export function Chat({ channel, label, messages, start, className }: ChatProps) {
  const durations = Array.from({ length: messages.length - start + 1 }, (_, index) => (index === messages.length - start ? REST : READ));
  const { ref, step, round } = useSteps<HTMLDivElement>(durations);

  return (
    <div ref={ref} role='img' aria-label={label}>
      <DiscordWindow channel={channel} className='shadow-xl shadow-primary/10 dark:shadow-black/40'>
        <div
          key={round}
          className={cn('flex animate-fade flex-col justify-end overflow-hidden mask-[linear-gradient(transparent,black_1.5rem)] px-4 pb-4', className)}
        >
          {messages.map(({ from, content }, index) => (
            <div
              key={index}
              className={cn(
                'grid shrink-0 transition-[grid-template-rows,opacity,translate] duration-500 ease-out motion-reduce:transition-none',
                index < start + step ? 'grid-rows-[1fr]' : 'translate-y-4 grid-rows-[0fr] opacity-0',
              )}
            >
              <div className='min-h-0 overflow-hidden'>
                <div className='pt-4'>
                  <DiscordMessage from={from}>{content}</DiscordMessage>
                </div>
              </div>
            </div>
          ))}
        </div>
      </DiscordWindow>
    </div>
  );
}
