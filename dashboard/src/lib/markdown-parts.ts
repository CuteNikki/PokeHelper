/** Parts of the site's texts, for the pictures and descriptions of shared links. */

/** A text's words, without the marks, links and pictures of Markdown. */
export const plain = (text: string) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|`|^(?:> |- |\d+\. )|^_|_$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The parts under its second titles, in order. */
export const partsOf = (text: string) =>
  text
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const end = part.indexOf('\n');
      return end === -1 ? { title: part.trim(), body: '' } : { title: part.slice(0, end).trim(), body: part.slice(end).trim() };
    });

/** What the paragraphs of a part start with in bold, like the news in the changelog, without the period at the end. */
export const highlightsOf = (body: string) => [...body.matchAll(/^\*\*(.+?)\*\*/gm)].map(([, start]) => plain(start).replace(/\.$/, ''));

/** A part's first paragraph with words, so not a picture or a block of code, or nothing without one. */
export const openingOf = (body: string) =>
  body
    .split(/\n\s*\n/)
    .filter((paragraph) => !paragraph.startsWith('```'))
    .map(plain)
    .find(Boolean) ?? '';
