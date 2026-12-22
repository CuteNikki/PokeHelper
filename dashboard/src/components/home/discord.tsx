import { cn } from 'cn';
import { Hash } from 'lucide-react';

/** Who writes in the demos. The people are made up. */
const PEOPLE = {
  bot: { name: 'Poke Helper', picture: '/poke-helper.png' },
  mira: { name: 'Mira', picture: '/pictures/mira.webp' },
  professor: { name: 'Professor', picture: '/pictures/professor.webp' },
};
export type Person = keyof typeof PEOPLE;

/** A Discord channel, as a window. */
export function DiscordWindow({ channel, className, children }: { channel: string; className?: string; children: React.ReactNode }) {
  return (
    // Messages that come in don't hold the page in place, which would scroll it along with them
    <div
      className={cn('overflow-hidden rounded-2xl border border-discord-border bg-discord-chat text-left text-discord-text [overflow-anchor:none]', className)}
    >
      <div className='flex h-12 items-center gap-2 border-b border-discord-border px-4 font-medium text-discord-heading'>
        <Hash className='size-5 text-discord-muted' />
        {channel}
      </div>
      {children}
    </div>
  );
}

interface PersonMessageProps {
  /** Someone of the demos, or else a name with a picture. */
  from?: Person;
  name?: string;
  picture?: React.ReactNode;
  /** Of their role, for their name. */
  color?: string;
  children: React.ReactNode;
}

/** A message with who wrote it. */
export function PersonMessage({ from, name = from && PEOPLE[from].name, picture, color, children }: PersonMessageProps) {
  return (
    <div className='flex gap-3'>
      {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
      {picture ?? (from && <img src={PEOPLE[from].picture} alt='' className='size-10 shrink-0 rounded-full bg-discord-grey object-cover' />)}
      <div className='min-w-0 flex-1 leading-snug'>
        <p className='flex items-center gap-1.5 font-medium text-discord-heading' style={{ color }}>
          {name}
          {from === 'bot' && <span className='rounded-sm bg-discord-blurple px-1 text-xs text-white'>APP</span>}
        </p>
        {children}
      </div>
    </div>
  );
}

/** The frame the bot's messages have, with a bar in their color. */
export function Box({ bar = 'border-l-primary', className, children }: { bar?: string; className?: string; children: React.ReactNode }) {
  return <div className={cn('mt-1 rounded-lg border border-l-4 border-discord-border bg-discord-box p-3', bar, className)}>{children}</div>;
}

export function BoxTitle({ children }: { children: React.ReactNode }) {
  return <p className='text-lg leading-tight font-bold text-discord-heading'>{children}</p>;
}

export function Mention({ children }: { children: React.ReactNode }) {
  return <span className='rounded-sm bg-discord-mention px-0.5 font-medium text-discord-mention-text'>@{children}</span>;
}

/** What texts of the demos are marked up with: `<b>`, `<m>` for a mention and `<br></br>`. */
export const RICH = {
  br: () => <br />,
  b: (text: React.ReactNode) => <strong>{text}</strong>,
  m: (text: React.ReactNode) => <Mention>{text}</Mention>,
};
