import { readFile } from 'node:fs/promises';
import path from 'node:path';

import Link from 'next/link';
import Markdown, { type Components } from 'react-markdown';

const FOLDER = path.join(process.cwd(), 'legal');

/** A new line within a paragraph. */
const BREAK = '\\\n';

/** What the texts leave open, as it shouldn't be in a public repository: the settings it's from, with lines separated by semicolons. */
const DETAILS = { address: process.env.LEGAL_ADDRESS, phone: process.env.LEGAL_PHONE };

/** Fill in the details. The line of one that isn't set is left out. */
function fillIn(text: string) {
  return Object.entries(DETAILS).reduce((filled, [name, value]) => {
    if (!value) return filled.replace(new RegExp(`(\\\\\\n)?.*\\{${name}\\}`, 'g'), '');
    const lines = value.split(';').map((line) => line.trim());
    return filled.replaceAll(`{${name}}`, () => lines.join(BREAK));
  }, text);
}

const idOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

const COMPONENTS: Components = {
  h1: ({ children }) => <h1 className='font-heading text-4xl leading-tight font-black text-foreground sm:text-5xl'>{children}</h1>,
  h2: ({ children }) => (
    <h2 id={idOf(String(children))} className='mt-12 scroll-mt-24 font-heading text-2xl font-extrabold text-foreground'>
      {children}
    </h2>
  ),
  p: ({ children }) => <p className='mt-4'>{children}</p>,
  ul: ({ children }) => <ul className='mt-4 list-disc space-y-3 pl-5 marker:text-ring'>{children}</ul>,
  strong: ({ children }) => <strong className='font-semibold text-foreground'>{children}</strong>,
  em: ({ children }) => <em className='text-sm not-italic'>{children}</em>,
  code: ({ children }) => <code className='rounded-sm bg-muted px-1 py-0.5 font-mono text-sm text-foreground'>{children}</code>,
  a: ({ href = '', children }) => (
    <Link href={href} className='font-medium text-primary underline underline-offset-4 hover:no-underline dark:text-ring'>
      {children}
    </Link>
  ),
};

/** One of the legal texts, read when the site is built, with its parts listed beside it where there's room. */
export async function LegalPage({ file }: { file: 'imprint' | 'privacy' | 'terms' }) {
  const text = fillIn(await readFile(path.join(FOLDER, `${file}.md`), 'utf8'));
  const titles = [...text.matchAll(/^## (.+)$/gm)].map(([, title]) => title);

  return (
    <div className='shell grid gap-16 py-12 sm:py-20 lg:grid-cols-[14rem_minmax(0,1fr)]'>
      <nav aria-label='On this page' className='max-lg:hidden'>
        <ul className='sticky top-24 grid gap-2.5 border-l pl-5 text-sm text-muted-foreground'>
          {titles.map((title) => (
            <li key={title}>
              <a href={`#${idOf(title)}`} className='hover:text-foreground'>
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <article className='max-w-3xl min-w-0 leading-7 text-pretty wrap-break-word text-foreground/80'>
        <Markdown components={COMPONENTS}>{text}</Markdown>
      </article>
    </div>
  );
}
