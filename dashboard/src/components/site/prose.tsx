import { cn } from 'cn';
import { Lightbulb } from 'lucide-react';
import { useLocale } from 'next-intl';
import { Geist_Mono } from 'next/font/google';
import Link from 'next/link';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { idOf } from '@/lib/headings';
import { localizeCommand } from '@/lib/reference';

/** The code font again, which the pages with texts load early, as code in them would move what's around it when the font comes. */
const codeFont = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const LINK = 'font-medium text-primary underline underline-offset-4 hover:no-underline dark:text-ring';

/** Something to type. Commands are written by their names in English, and shown as they're called in the page's language. */
function InlineCode({ children }: { children?: React.ReactNode }) {
  const locale = useLocale();
  return (
    <code className='rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.875em] wrap-break-word text-foreground'>
      {typeof children === 'string' ? localizeCommand(children, locale) : children}
    </code>
  );
}

const COMPONENTS: Components = {
  h1: ({ children }) => <h1 className='font-heading text-4xl leading-tight font-black tracking-tight text-foreground sm:text-5xl'>{children}</h1>,
  h2: ({ children }) => (
    <h2 id={idOf(String(children))} className='mt-12 scroll-mt-24 font-heading text-2xl font-extrabold text-foreground'>
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className='mt-8 font-heading text-lg font-extrabold text-foreground'>{children}</h3>,
  p: ({ children }) => <p className='mt-4'>{children}</p>,
  ul: ({ children }) => <ul className='mt-4 list-disc space-y-3 pl-5 marker:text-ring'>{children}</ul>,
  ol: ({ children }) => <ol className='mt-4 list-decimal space-y-3 pl-5 marker:font-heading marker:font-extrabold marker:text-ring'>{children}</ol>,
  strong: ({ children }) => <strong className='font-semibold text-foreground'>{children}</strong>,
  em: ({ children }) => <em className='text-sm not-italic'>{children}</em>,
  code: ({ children }) => <InlineCode>{children}</InlineCode>,
  a: ({ href = '', children }) =>
    // Leads to Discord, which can't be loaded ahead
    href === '/invite' ? (
      <a href={href} className={LINK}>
        {children}
      </a>
    ) : (
      <Link href={href} className={LINK}>
        {children}
      </Link>
    ),
  // A tip
  blockquote: ({ children }) => (
    <aside className='mt-6 flex gap-3 rounded-2xl border border-ring/30 bg-primary/5 p-4 *:min-w-0 dark:bg-ring/10 [&_p]:mt-0'>
      <Lightbulb className='mt-1 size-5 shrink-0 text-primary dark:text-ring' />
      <div>{children}</div>
    </aside>
  ),
  table: ({ children }) => (
    <div className='mt-6 overflow-x-auto rounded-2xl border'>
      <table className='w-full text-left text-sm'>{children}</table>
    </div>
  ),
  th: ({ children }) => <th className='border-b bg-muted/40 px-4 py-3 font-medium text-foreground'>{children}</th>,
  td: ({ children }) => <td className='border-t px-4 py-3 align-top'>{children}</td>,
};

const PLUGINS = [remarkGfm];

/** A long text from Markdown. */
export function Prose({ text, components, className }: { text: string; components?: Components; className?: string }) {
  return (
    <div className={cn(codeFont.variable, 'leading-7 text-pretty wrap-break-word text-foreground/80', className)}>
      <Markdown remarkPlugins={PLUGINS} components={{ ...COMPONENTS, ...components }}>
        {text}
      </Markdown>
    </div>
  );
}

const INLINE: Components = { ...COMPONENTS, p: ({ children }) => children };

/** A sentence from Markdown, within another element. */
export function InlineProse({ text }: { text: string }) {
  return <Markdown components={INLINE}>{text}</Markdown>;
}
