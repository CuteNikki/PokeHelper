import type { SVGProps } from 'react';

/** A crown in one piece. Lucide's has its band apart from the rest, which looks broken once it's filled. */
export function Crown(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth={2} strokeLinecap='round' strokeLinejoin='round' data-crown {...props}>
      <path d='M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246V20a1 1 0 0 1-1 1H5.853a1 1 0 0 1-1-1v-3.735L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z' />
      <path d='M4.853 16.265h14.294' />
    </svg>
  );
}
