import { getLocale } from 'next-intl/server';
import { Contents } from '@/components/site/contents';
import { Prose } from '@/components/site/prose';
import { monthsOf, type TitleGroup, titlesOf } from '@/lib/headings';
import { readText } from '@/lib/texts';

/** A new line within a paragraph. */
const BREAK = '\\\n';

/** Fill in what the texts leave open, as it shouldn't be in a public repository. The line of a detail that isn't set is left out. */
function fillIn(text: string) {
  // Settings have their lines separated by semicolons
  const details = { address: process.env.LEGAL_ADDRESS, phone: process.env.LEGAL_PHONE };
  return Object.entries(details).reduce((filled, [name, value]) => {
    if (!value) return filled.replace(new RegExp(`(\\\\\\n)?.*\\{${name}\\}`, 'g'), '');
    const lines = value.split(';').map((line) => line.trim());
    return filled.replaceAll(`{${name}}`, () => lines.join(BREAK));
  }, text);
}

/** One of the legal texts, with its parts listed beside it where there's room. */
export async function LegalPage({ file }: { file: 'imprint' | 'privacy' | 'terms' }) {
  return <TextPage text={fillIn(await readText('legal', file, await getLocale()))} />;
}

/** One of the site's long texts, like the changelog or the FAQ, with its parts listed beside it where there's room. */
export async function SiteText({ file }: { file: 'changelog' | 'faq' }) {
  const text = await readText('texts', file, await getLocale());
  // The changelog grows by the day, so its days are listed under months that fold
  return <TextPage text={text} groups={file === 'changelog' ? monthsOf(titlesOf(text)) : undefined} />;
}

function TextPage({ text, groups }: { text: string; groups?: TitleGroup[] }) {
  return (
    <div className='shell grid gap-16 py-12 sm:py-20 lg:grid-cols-[14rem_minmax(0,1fr)]'>
      <Contents titles={titlesOf(text)} groups={groups} className='max-lg:hidden' />
      <article className='max-w-3xl min-w-0'>
        <Prose text={text} />
      </article>
    </div>
  );
}
