import { cn } from 'cn';

/** A server's icon, which is its first letter on a color until the bot's real ones are there. */
export function ServerIcon({ name, hue, className }: { name: string; hue: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('grid size-8 shrink-0 place-items-center rounded-lg text-sm font-medium text-white', className)}
      style={{ backgroundColor: `hsl(${hue} 55% 38%)` }}
    >
      {name[0]}
    </span>
  );
}
