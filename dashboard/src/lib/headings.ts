/** A title as the end of a link to it. */
export const idOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

/** The titles of a text's parts. */
export const titlesOf = (text: string) => [...text.matchAll(/^## (.+)$/gm)].map(([, title]) => title);

/** Parts of a text under one name, like a month's entries of the changelog. */
export interface TitleGroup {
  name: string;
  titles: string[];
}

/** A date's day, in English "December 20, 2026" and in German "20. Dezember 2026", left out for its month. */
const DAY = /^\d{1,2}\. | \d{1,2},/;

/** The changelog's entries by month, in their order. An entry that's a whole month, like "August 2026", is a group of its own. */
export function monthsOf(titles: string[]): TitleGroup[] {
  const groups: TitleGroup[] = [];
  for (const title of titles) {
    const name = title.replace(DAY, '');
    const last = groups.at(-1);
    if (last?.name === name) last.titles.push(title);
    else groups.push({ name, titles: [title] });
  }
  return groups;
}

/** A date without its year, as it's listed under its month: "December 20" or "20. Dezember". */
export const withoutYear = (title: string) => title.replace(/,? \d{4}$/, '');
