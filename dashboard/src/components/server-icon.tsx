import { cn } from 'cn';

/** The first letters of up to two words, like Discord shows a server without an icon. */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    // Not a dash between two words
    .filter((word) => /[\p{L}\p{N}]/u.test(word))
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('');

/** A server's icon, or its initials if it has none. */
export function ServerIcon({ name, icon, className }: { name: string; icon: string | null; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-xs font-medium text-primary-foreground', className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
      {icon ? <img src={icon} alt='' className='size-full bg-sidebar object-cover playground:bg-white' /> : initialsOf(name)}
    </span>
  );
}
