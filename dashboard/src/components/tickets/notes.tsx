import { TriangleAlert } from 'lucide-react';

export interface Note {
  text: string;
  /** Whether it's something to fix. */
  isWarning: boolean;
}

/** How something is doing in Discord, under its preview, with a sign in front of what's to fix. */
export function Notes({ notes }: { notes: Note[] }) {
  return (
    <div role='status' className='grid gap-2 text-sm text-muted-foreground'>
      {notes.map(({ text, isWarning }) => (
        <p key={text} className='flex gap-2'>
          {isWarning && <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />}
          <span className='min-w-0 wrap-break-word'>{text}</span>
        </p>
      ))}
    </div>
  );
}
