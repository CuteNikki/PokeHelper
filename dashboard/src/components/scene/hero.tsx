import { cn } from 'cn';

import { Landscape } from '@/components/scene/landscape';

/**
 * A page that starts with its heading in the sky. The hills are always under the heading, however many lines it has, and the rest of the page is
 * under the hills, so no text is ever on top of them.
 * @param raised Whether the rest starts over the hills. Only for when it starts with cards or tabs, which have their own background.
 * @param className For the width of both.
 */
export function Hero({
  heading,
  raised = false,
  className,
  children,
}: {
  heading: React.ReactNode;
  raised?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Up to the top, under the header, which lets it through */}
      <div className='relative isolate -mt-14 pt-14'>
        <Landscape under />
        <div className={cn('shell pt-14 pb-40 sm:pt-20', className)}>{heading}</div>
      </div>
      <div className={cn('relative shell pb-14 sm:pb-20', raised && '-mt-14', className)}>{children}</div>
    </>
  );
}
